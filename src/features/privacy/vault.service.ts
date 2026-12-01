import { createHash, createPublicKey } from "node:crypto";
import { z } from "zod";

import { canonicalPublicKeyJwk, VAULT_ALGORITHM, VAULT_FORMAT_VERSION, VAULT_RECOVERY_ITERATIONS } from "./vault-contract";
import { canOwnSchoolVault, requireRecentAuthentication } from "./privacy-policy";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);
const publicJwk = z.object({ kty: z.literal("RSA"), n: base64url.length(512), e: z.literal("AQAB"), alg: z.string().optional(), ext: z.boolean().optional(), key_ops: z.array(z.string()).optional() });
const recoveryEnvelope = z.object({ label: z.string().trim().min(3).max(120), ciphertext: base64url.length(64), nonce: base64url.length(16), salt: base64url.length(22), iterations: z.literal(VAULT_RECOVERY_ITERATIONS) });
export const activateVaultSchema = z.object({
  keyVerifier: base64url.length(43),
  device: z.object({ name: z.string().trim().min(2).max(120), platform: z.string().trim().min(2).max(40), publicKeyJwk: publicJwk, publicKeyFingerprint: base64url.length(43), wrappedKey: base64url.length(512) }),
  recoveryEnvelopes: z.array(recoveryEnvelope).length(2).refine((items) => new Set(items.map((item) => item.label.toLowerCase())).size === 2, "Recovery labels must be different."),
});

export function serverPublicKeyFingerprint(jwk: JsonWebKey) {
  return createHash("sha256").update(canonicalPublicKeyJwk(jwk)).digest("base64url");
}

export async function vaultSnapshot(schoolId: string, userId: string) {
  const [vault, devices, recovery] = await Promise.all([
    prisma.schoolVault.findUnique({ where: { schoolId }, select: { status: true, algorithm: true, formatVersion: true, activeKeyVersion: true, activatedAt: true, recoveryVerifiedAt: true } }),
    prisma.vaultDevice.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, platform: true, status: true, publicKeyFingerprint: true, approvedAt: true, revokedAt: true, lastActiveAt: true, userId: true } }),
    prisma.vaultRecoveryEnvelope.findMany({ where: { schoolId }, orderBy: { createdAt: "asc" }, select: { id: true, label: true, verifiedAt: true, createdAt: true } }),
  ]);
  return { vault, devices, recovery, currentUserDeviceIds: devices.filter((device) => device.userId === userId && device.status === "APPROVED").map((device) => device.id) };
}

export async function activateContactVault(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) {
    throw new ApiError(403, "Only the school's designated Principal can activate the vault.");
  }
  await requireRecentAuthentication(actor);
  const input = activateVaultSchema.parse(value);
  try {
    const key = createPublicKey({ key: input.device.publicKeyJwk, format: "jwk" });
    if (key.asymmetricKeyDetails?.modulusLength !== 3072) throw new Error("Invalid modulus");
  } catch {
    throw new ApiError(400, "A valid 3072-bit RSA device public key is required.");
  }
  if (serverPublicKeyFingerprint(input.device.publicKeyJwk) !== input.device.publicKeyFingerprint) throw new ApiError(400, "Device public-key fingerprint mismatch.");
  return prisma.$transaction(async (tx) => {
    if (await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { schoolId: true } })) throw new ApiError(409, "The school vault is already initialized.");
    const keyVersion = await tx.vaultKeyVersion.create({ data: { schoolId: actor.schoolId, category: "CONTACT", version: 1, status: "PENDING" } });
    const device = await tx.vaultDevice.create({ data: { schoolId: actor.schoolId, userId: actor.userId, name: input.device.name, platform: input.device.platform, publicKeyJwk: input.device.publicKeyJwk, publicKeyFingerprint: input.device.publicKeyFingerprint, status: "APPROVED", approvedByUserId: actor.userId, approvedAt: new Date() } });
    await tx.schoolVault.create({ data: { schoolId: actor.schoolId, keyVerifier: input.keyVerifier } });
    await tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: keyVersion.id, wrappedKey: input.device.wrappedKey } });
    const recovery = await Promise.all(input.recoveryEnvelopes.map((envelope) => tx.vaultRecoveryEnvelope.create({ data: { schoolId: actor.schoolId, keyVersionId: keyVersion.id, ...envelope }, select: { id: true, label: true } })));
    const plaintextCount = await tx.student.count({ where: { schoolId: actor.schoolId, OR: [{ phone: { not: null } }, { alternatePhone: { not: null } }, { email: { not: null } }, { address: { not: null } }, { fatherPhone: { not: null } }, { fatherEmail: { not: null } }, { motherPhone: { not: null } }, { motherEmail: { not: null } }, { guardianPhone: { not: null } }, { doctorPhone: { not: null } }] } });
    await tx.schoolPrivacyPolicy.upsert({ where: { schoolId: actor.schoolId }, create: { schoolId: actor.schoolId, contactMigrationStatus: plaintextCount === 0 ? "VERIFIED" : "BLOCKED" }, update: { contactMigrationStatus: plaintextCount === 0 ? "VERIFIED" : "BLOCKED" } });
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "CREATE", entityType: "SCHOOL_VAULT", entityId: actor.schoolId, summary: "Initialized the school Contact Vault on its first authorized device.", metadata: { algorithm: VAULT_ALGORITHM, formatVersion: VAULT_FORMAT_VERSION, recoveryEnvelopeCount: recovery.length, plaintextStudentCount: plaintextCount } });
    return { deviceId: device.id, keyVersionId: keyVersion.id, recovery, plaintextStudentCount: plaintextCount };
  });
}

export async function verifyRecoveryEnvelope(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) {
    throw new ApiError(403, "Only the school's designated Principal can verify vault recovery.");
  }
  await requireRecentAuthentication(actor);
  const input = z.object({ recoveryEnvelopeId: z.string().min(1), keyVerifier: base64url.length(43) }).parse(value);
  return prisma.$transaction(async (tx) => {
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId } });
    if (!vault || vault.keyVerifier !== input.keyVerifier) throw new ApiError(400, "Recovery verification failed.");
    const changed = await tx.vaultRecoveryEnvelope.updateMany({ where: { id: input.recoveryEnvelopeId, schoolId: actor.schoolId, verifiedAt: null }, data: { verifiedAt: new Date() } });
    if (changed.count !== 1) throw new ApiError(404, "Unverified recovery envelope not found.");
    const verified = await tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, verifiedAt: { not: null } } });
    if (verified >= 2) {
      const activatedAt = new Date();
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { status: "ACTIVE", activatedAt, recoveryVerifiedAt: activatedAt } });
      await tx.vaultKeyVersion.updateMany({ where: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion }, data: { status: "ACTIVE", activatedAt } });
    }
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_RECOVERY", entityId: input.recoveryEnvelopeId, summary: "Verified a school-controlled vault recovery arrangement.", metadata: { verifiedRecoveryCount: verified } });
    return { verifiedRecoveryCount: verified, vaultActive: verified >= 2 };
  });
}

export async function requireAuthorizedVaultDevice(actor: AuditActor, deviceId: string | null) {
  if (!deviceId) throw new ApiError(401, "An authorized vault device is required.");
  const device = await prisma.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
  if (!device) throw new ApiError(403, "This device is not authorized for the school vault.");
  const active = await prisma.vaultDevice.updateMany({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, data: { lastActiveAt: new Date() } });
  if (active.count !== 1) throw new ApiError(403, "This device is no longer authorized.");
  return device;
}
