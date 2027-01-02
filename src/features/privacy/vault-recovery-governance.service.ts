import { createHash } from "node:crypto";
import { z } from "zod";

import { requireTenant } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { revokeStaffAuthorizations } from "@/lib/authorization/revocation";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { requireSensitiveSession } from "@/lib/sensitive-session";

export type VaultRecoveryEligibility = {
  schoolId: string;
  vaultStatus: string | null;
  activeKeyVersion: number | null;
  verifiedRecoveryEnvelopeCount: number;
  approvedDeviceCount: number;
  currentAuthorityMembershipId: string | null;
  /**
   * Explicitly distinguishes account recovery (Clerk login) from cryptographic
   * Vault recovery. If zero verified recovery envelopes and zero approved
   * devices exist, encrypted data is cryptographically unrecoverable without
   * breaking AES-256-GCM zero-knowledge guarantees.
   */
  cryptographicRecoveryStatus:
    | "VAULT_NOT_INITIALIZED"
    | "COOPERATIVE_DEVICE_AVAILABLE"
    | "RECOVERY_ENVELOPE_REQUIRED"
    | "CRYPTOGRAPHICALLY_UNRECOVERABLE";
};

export async function assessVaultRecoveryEligibility(
  schoolId: string,
): Promise<VaultRecoveryEligibility> {
  const [vault, authority] = await Promise.all([
    prisma.schoolVault.findUnique({
      where: { schoolId },
      select: { status: true, activeKeyVersion: true, ownerMembershipId: true },
    }),
    prisma.membership.findFirst({
      where: { schoolId, isActive: true, isPrivacyAuthority: true, role: "SCHOOL_ADMIN" },
      select: { id: true },
    }),
  ]);

  if (!vault) {
    return {
      schoolId,
      vaultStatus: null,
      activeKeyVersion: null,
      verifiedRecoveryEnvelopeCount: 0,
      approvedDeviceCount: 0,
      currentAuthorityMembershipId: authority?.id ?? null,
      cryptographicRecoveryStatus: "VAULT_NOT_INITIALIZED",
    };
  }

  const keyVersion = await prisma.vaultKeyVersion.findUnique({
    where: {
      schoolId_category_version: {
        schoolId,
        category: "CONTACT",
        version: vault.activeKeyVersion,
      },
    },
    select: { id: true },
  });

  const [verifiedRecoveryEnvelopeCount, approvedDeviceCount] = await Promise.all([
    keyVersion
      ? prisma.vaultRecoveryEnvelope.count({
          where: {
            schoolId,
            keyVersionId: keyVersion.id,
            verifiedAt: { not: null },
            proofCommitment: { not: null },
          },
        })
      : Promise.resolve(0),
    prisma.vaultDevice.count({
      where: { schoolId, status: "APPROVED", revokedAt: null },
    }),
  ]);

  const cryptographicRecoveryStatus =
    approvedDeviceCount > 0
      ? "COOPERATIVE_DEVICE_AVAILABLE"
      : verifiedRecoveryEnvelopeCount > 0
        ? "RECOVERY_ENVELOPE_REQUIRED"
        : "CRYPTOGRAPHICALLY_UNRECOVERABLE";

  return {
    schoolId,
    vaultStatus: vault.status,
    activeKeyVersion: vault.activeKeyVersion,
    verifiedRecoveryEnvelopeCount,
    approvedDeviceCount,
    currentAuthorityMembershipId: authority?.id ?? vault.ownerMembershipId ?? null,
    cryptographicRecoveryStatus,
  };
}

const recoveryGovernanceSchema = z
  .object({
    incomingMembershipId: z.string().min(1).max(128),
    governanceResolutionRef: z.string().trim().min(6).max(200),
    reason: z.string().trim().min(12).max(1000),
    /**
     * Client-computed commitment proving possession of a verified school-held
     * offline recovery envelope (never a plaintext recovery passphrase or key).
     */
    recoveryProofCommitment: z.string().trim().min(16).max(128).optional(),
  })
  .strict();

/**
 * School-controlled emergency governance takeover when the prior Principal is
 * unavailable or resigned. Preserves AES-256-GCM zero-knowledge guarantees:
 * - SUPER_ADMIN can NEVER grant themselves Privacy Authority or decrypt data.
 * - Requires an active SCHOOL_ADMIN in the same school + recent authentication.
 * - If an active Vault exists, requires a matching verified recovery envelope
 *   commitment — account recovery alone never bypasses encryption.
 * - Atomically revokes the former owner's Privacy Authority, Vault devices,
 *   contact grants, and sensitive sessions, and writes a complete audit trail.
 */
export async function authorizeSchoolControlledRecovery(value: unknown) {
  const input = recoveryGovernanceSchema.parse(value);
  const actor = await requireTenant();

  if (actor.role !== "SCHOOL_ADMIN") {
    throw new ApiError(
      403,
      "Only an active School Administrator of this school may initiate school-controlled privacy recovery.",
    );
  }
  await requireSensitiveSession(actor);

  const limit = await consumeRateLimit(
    "vault-recovery-governance",
    actor.schoolId,
    3,
    24 * 60 * 60_000,
  );
  if (!limit.allowed) {
    throw new ApiError(429, "Too many recovery governance attempts.");
  }

  return prisma.$transaction(
    async (tx) => {
      const [vault, incoming, previousAuthorities] = await Promise.all([
        tx.schoolVault.findUnique({
          where: { schoolId: actor.schoolId },
          select: { status: true, activeKeyVersion: true, ownerMembershipId: true },
        }),
        tx.membership.findFirst({
          where: {
            id: input.incomingMembershipId,
            schoolId: actor.schoolId,
            isActive: true,
            role: "SCHOOL_ADMIN",
          },
          select: { id: true, userId: true, isPrivacyAuthority: true },
        }),
        tx.membership.findMany({
          where: {
            schoolId: actor.schoolId,
            isPrivacyAuthority: true,
          },
          select: { id: true, userId: true },
        }),
      ]);

      if (!incoming) {
        throw new ApiError(
          404,
          "Incoming Privacy Authority must be an active School Administrator in this school.",
        );
      }

      if (vault && vault.status === "ACTIVE") {
        if (!input.recoveryProofCommitment) {
          throw new ApiError(
            409,
            "Active Contact Vault recovery requires a verified school-held recovery envelope commitment. Account recovery does not bypass encryption.",
          );
        }
        const keyVersion = await tx.vaultKeyVersion.findUnique({
          where: {
            schoolId_category_version: {
              schoolId: actor.schoolId,
              category: "CONTACT",
              version: vault.activeKeyVersion,
            },
          },
          select: { id: true },
        });
        const matchedEnvelope = keyVersion
          ? await tx.vaultRecoveryEnvelope.findFirst({
              where: {
                schoolId: actor.schoolId,
                keyVersionId: keyVersion.id,
                verifiedAt: { not: null },
                proofCommitment: input.recoveryProofCommitment,
              },
              select: { id: true },
            })
          : null;
        if (!matchedEnvelope) {
          throw new ApiError(
            403,
            "Recovery envelope proof did not match any verified school recovery arrangement.",
          );
        }
      }

      for (const prev of previousAuthorities) {
        if (prev.id === incoming.id) continue;
        await revokeStaffAuthorizations(tx, {
          schoolId: actor.schoolId,
          targetMembershipId: prev.id,
          targetUserId: prev.userId,
          reason: "RECOVERY_TAKEOVER",
          actor,
          detail: input.governanceResolutionRef,
          revokePrivacyAuthority: true,
          revokeVaultDevices: true,
          revokeContactGrants: true,
          expireSensitiveSessions: true,
        });
      }

      const now = new Date();
      await tx.membership.update({
        where: { id: incoming.id },
        data: {
          isPrivacyAuthority: true,
          privacyAuthorityGrantedAt: now,
          privacyAuthorityGrantedBy: actor.userId,
          authorizationVersion: { increment: 1 },
        },
      });

      if (vault) {
        await tx.schoolVault.update({
          where: { schoolId: actor.schoolId },
          data: { ownerMembershipId: incoming.id },
        });
      }

      await writeAuditLog(tx, {
        actor,
        module: "SYSTEM",
        action: "UPDATE",
        entityType: "PRIVACY_AUTHORITY_RECOVERY",
        entityId: incoming.id,
        summary: "Completed school-controlled Privacy Authority recovery governance.",
        metadata: {
          incomingMembershipId: incoming.id,
          previousAuthorityIds: previousAuthorities.map((item) => item.id),
          governanceResolutionDigest: createHash("sha256")
            .update(input.governanceResolutionRef)
            .digest("hex"),
          reasonDigest: createHash("sha256").update(input.reason).digest("hex"),
          vaultActive: vault?.status === "ACTIVE",
        },
      });

      return {
        schoolId: actor.schoolId,
        newAuthorityMembershipId: incoming.id,
        previousAuthoritiesRevoked: previousAuthorities.filter(
          (item) => item.id !== incoming.id,
        ).length,
        vaultOwnershipBound: Boolean(vault),
      };
    },
    { isolationLevel: "Serializable" },
  );
}
