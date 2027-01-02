import { createHash } from "node:crypto";
import { z } from "zod";

import { requireTenant } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { revokeStaffAuthorizations } from "@/lib/authorization/revocation";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import { approvalMatchesPendingDevice, approveVaultDeviceSchema, requestVaultDeviceSchema, vaultDevicePublicJwkSchema } from "./vault-device-enrollment-core";
import { canOwnSchoolVault } from "./privacy-policy-core";
import { serverPublicKeyFingerprint, validateDevicePublicKey } from "./vault.service";

const transferSchema = approveVaultDeviceSchema.extend({
  targetMembershipId: z.string().min(1).max(128),
  targetDeviceId: z.string().min(1).max(128),
  reason: z.string().trim().min(10).max(1000),
}).strict();

export async function requestSuccessionDevice(value: unknown) {
  const input = requestVaultDeviceSchema.strict().parse(value);
  const member = await requireTenant();
  if (member.role !== "SCHOOL_ADMIN" || canOwnSchoolVault(member)) {
    throw new ApiError(403, "An active non-Principal school administrator is required.");
  }
  await requireSensitiveSession(member);
  validateDevicePublicKey(input.publicKeyJwk, input.publicKeyFingerprint);
  const limit = await consumeRateLimit("principal-succession-device", member.id, 3, 24 * 60 * 60_000);
  if (!limit.allowed) throw new ApiError(429, "Too many succession device requests.");
  return prisma.$transaction(async (tx) => {
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: member.schoolId }, select: { status: true } });
    if (vault?.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault must be active before succession.");
    const existing = await tx.vaultDevice.findUnique({ where: { schoolId_publicKeyFingerprint: { schoolId: member.schoolId, publicKeyFingerprint: input.publicKeyFingerprint } }, select: { id: true } });
    if (existing) throw new ApiError(409, "This device key is already registered.");
    const device = await tx.vaultDevice.create({ data: { schoolId: member.schoolId, userId: member.userId, name: input.name, platform: input.platform, publicKeyJwk: input.publicKeyJwk, publicKeyFingerprint: input.publicKeyFingerprint, status: "PENDING" }, select: { id: true, status: true } });
    await writeAuditLog(tx, { actor: member, module: "SYSTEM", action: "CREATE", entityType: "PRINCIPAL_SUCCESSION_DEVICE", entityId: device.id, summary: "Registered a pending Principal-succession device." });
    return { deviceId: device.id, status: device.status };
  }, { isolationLevel: "Serializable" });
}

export async function transferPrincipalVaultOwnership(approverDeviceId: string | null, value: unknown) {
  const input = transferSchema.parse(value);
  const actor = await requireTenant();
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the current designated Principal may transfer Vault ownership.");
  await requireSensitiveSession(actor);
  if (!approverDeviceId) throw new ApiError(401, "An authorized current Principal device is required.");
  const limit = await consumeRateLimit("principal-succession-transfer", actor.id, 3, 24 * 60 * 60_000);
  if (!limit.allowed) throw new ApiError(429, "Too many succession attempts.");
  return prisma.$transaction(async (tx) => {
    const [vault, authorities, target, approverDevice, targetDevice] = await Promise.all([
      tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true, ownerMembershipId: true } }),
      tx.membership.findMany({ where: { schoolId: actor.schoolId, isActive: true, role: "SCHOOL_ADMIN", isPrivacyAuthority: true }, select: { id: true } }),
      tx.membership.findFirst({ where: { id: input.targetMembershipId, schoolId: actor.schoolId, isActive: true, role: "SCHOOL_ADMIN" }, select: { id: true, userId: true, designation: true, isPrivacyAuthority: true } }),
      tx.vaultDevice.findFirst({ where: { id: approverDeviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } }),
      tx.vaultDevice.findFirst({ where: { id: input.targetDeviceId, schoolId: actor.schoolId, status: "PENDING", revokedAt: null }, select: { id: true, userId: true, publicKeyJwk: true, publicKeyFingerprint: true } }),
    ]);
    if (vault?.status !== "ACTIVE" || vault.activeKeyVersion !== input.keyVersion) throw new ApiError(409, "The active Vault key changed. Unlock it again and retry.");
    if (authorities.length !== 1 || authorities[0]?.id !== actor.id) throw new ApiError(409, "Resolve the designated Privacy Authority records before succession.");
    if (!vault.ownerMembershipId || vault.ownerMembershipId !== actor.id) throw new ApiError(409, "Vault ownership is missing or no longer matches the approving administrator.");
    if (!target || target.id === actor.id || canOwnSchoolVault({ role: "SCHOOL_ADMIN", isPrivacyAuthority: target.isPrivacyAuthority })) throw new ApiError(404, "Eligible successor not found.");
    if (!approverDevice) throw new ApiError(403, "The approving browser is not an authorized current Principal device.");
    if (!targetDevice || targetDevice.userId !== target.userId) throw new ApiError(409, "The pending device does not belong to the selected successor.");
    const parsedJwk = vaultDevicePublicJwkSchema.parse(targetDevice.publicKeyJwk);
    if (!approvalMatchesPendingDevice({ storedFingerprint: targetDevice.publicKeyFingerprint, calculatedFingerprint: serverPublicKeyFingerprint(parsedJwk), submittedFingerprint: input.publicKeyFingerprint })) throw new ApiError(409, "Successor device identity changed. Do not continue.");
    const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: input.keyVersion } }, select: { id: true, status: true } });
    if (key?.status !== "ACTIVE") throw new ApiError(409, "The active Vault key version is unavailable.");
    const [approverEnvelope, verifiedRecovery, pendingRotation] = await Promise.all([
      tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: approverDevice.id, keyVersionId: key.id } }, select: { id: true } }),
      tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: key.id, verifiedAt: { not: null } } }),
      tx.vaultKeyVersion.count({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" } }),
    ]);
    if (!approverEnvelope || verifiedRecovery < 2 || pendingRotation > 0) throw new ApiError(409, "Complete recovery verification and any key rotation before succession.");
    await tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: targetDevice.id, keyVersionId: key.id, wrappedKey: input.wrappedKey } });
    const approved = await tx.vaultDevice.updateMany({ where: { id: targetDevice.id, schoolId: actor.schoolId, userId: target.userId, status: "PENDING", revokedAt: null }, data: { status: "APPROVED", approvedByUserId: actor.userId, approvedAt: new Date() } });
    if (approved.count !== 1) throw new ApiError(409, "Successor device changed. Refresh and retry.");
    const now = new Date();
    const former = await tx.membership.updateMany({
      where: { id: actor.id, schoolId: actor.schoolId, isActive: true, isPrivacyAuthority: true },
      data: { isPrivacyAuthority: false, designation: "Former Principal" },
    });
    if (former.count !== 1) throw new ApiError(409, "Principal membership changed. No transfer was applied.");
    const successor = await tx.membership.updateMany({
      where: { id: target.id, schoolId: actor.schoolId, isActive: true, role: "SCHOOL_ADMIN", isPrivacyAuthority: false },
      data: {
        isPrivacyAuthority: true,
        privacyAuthorityGrantedAt: now,
        privacyAuthorityGrantedBy: actor.userId,
        authorizationVersion: { increment: 1 },
        designation: "Principal",
      },
    });
    if (successor.count !== 1) throw new ApiError(409, "Successor membership changed. No transfer was applied.");
    await tx.schoolVault.update({
      where: { schoolId: actor.schoolId },
      data: { ownerMembershipId: target.id },
    });
    await revokeStaffAuthorizations(tx, {
      schoolId: actor.schoolId,
      targetMembershipId: actor.id,
      targetUserId: actor.userId,
      reason: "PRINCIPAL_SUCCESSION",
      actor,
      revokePrivacyAuthority: false,
      revokeVaultDevices: true,
      revokeContactGrants: true,
      expireSensitiveSessions: true,
      now,
    });
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "PRINCIPAL_SUCCESSION", entityId: target.id, summary: "Transferred designated Privacy Authority and Vault ownership to an authorized successor device.", metadata: { fromMembershipId: actor.id, toMembershipId: target.id, deviceId: targetDevice.id, keyVersion: input.keyVersion, reasonDigest: createHash("sha256").update(input.reason).digest("hex") } });
    return { successorMembershipId: target.id, successorDeviceId: targetDevice.id, keyVersion: input.keyVersion, transferred: true };
  }, { isolationLevel: "Serializable" });
}
