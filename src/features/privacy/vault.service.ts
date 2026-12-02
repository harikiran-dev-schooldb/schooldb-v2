import { createHash, createPublicKey, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { canonicalPublicKeyJwk, VAULT_ALGORITHM, VAULT_FORMAT_VERSION, VAULT_RECOVERY_ITERATIONS } from "./vault-contract";
import { canOwnSchoolVault, requireRecentAuthentication } from "./privacy-policy";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { safeDatabaseError } from "@/lib/database-error";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);
const publicJwk = z.object({ kty: z.literal("RSA"), n: base64url.length(512), e: z.literal("AQAB"), alg: z.string().optional(), ext: z.boolean().optional(), key_ops: z.array(z.string()).optional() });
const recoveryEnvelope = z.object({ label: z.string().trim().min(3).max(120), ciphertext: base64url.length(64), nonce: base64url.length(16), salt: base64url.length(22), iterations: z.literal(VAULT_RECOVERY_ITERATIONS), proofCommitment: base64url.length(43) });
export const activateVaultSchema = z.object({
  keyVerifier: base64url.length(43),
  device: z.object({ name: z.string().trim().min(2).max(120), platform: z.string().trim().min(2).max(40), publicKeyJwk: publicJwk, publicKeyFingerprint: base64url.length(43), wrappedKey: base64url.length(512) }),
  recoveryEnvelopes: z.array(recoveryEnvelope).length(2).refine((items) => new Set(items.map((item) => item.label.toLowerCase())).size === 2 && new Set(items.map(item => item.proofCommitment)).size === 2, "Recovery labels and proof commitments must be different."),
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
    const plaintextCount = await tx.student.count({ where: { schoolId: actor.schoolId, OR: [{ phone: { not: null } }, { alternatePhone: { not: null } }, { email: { not: null } }, { address: { not: null } }, { city: { not: null } }, { district: { not: null } }, { state: { not: null } }, { pincode: { not: null } }, { country: { not: null } }, { fatherPhone: { not: null } }, { fatherEmail: { not: null } }, { motherPhone: { not: null } }, { motherEmail: { not: null } }, { guardianPhone: { not: null } }, { doctorPhone: { not: null } }] } });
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
  const input = z.object({ recoveryEnvelopeId: z.string().min(1), keyVerifier: base64url.length(43), proof: base64url.length(43).optional() }).parse(value);
  return prisma.$transaction(async (tx) => {
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId } });
    if (!vault || vault.keyVerifier !== input.keyVerifier) throw new ApiError(400, "Recovery verification failed.");
    if (vault.status === "LOCKED") throw new ApiError(409, "The vault is locked.");
    const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true } });
    if (!key) throw new ApiError(409, "The current vault key is unavailable.");
    const where = { id: input.recoveryEnvelopeId, schoolId: actor.schoolId, keyVersionId: key.id };
    const envelope = await tx.vaultRecoveryEnvelope.findFirst({ where, select: { id: true, proofCommitment: true } });
    if (!envelope) throw new ApiError(404, "Recovery envelope not found.");
    if (envelope.proofCommitment) {
      if (!input.proof) throw new ApiError(400, "The recovery copy proof is required.");
      const expected = Buffer.from(envelope.proofCommitment, "utf8");
      const actual = Buffer.from(createHash("sha256").update(input.proof).digest("base64url"), "utf8");
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw new ApiError(400, "Recovery copy proof did not match.");
    }
    const changed = await tx.vaultRecoveryEnvelope.updateMany({ where: { ...where, verifiedAt: null }, data: { verifiedAt: new Date() } });
    const verified = await tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: key.id, verifiedAt: { not: null } } });
    if (verified >= 2 && vault.status === "PENDING_RECOVERY") {
      const activatedAt = new Date();
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { status: "ACTIVE", activatedAt, recoveryVerifiedAt: activatedAt } });
      await tx.vaultKeyVersion.updateMany({ where: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion }, data: { status: "ACTIVE", activatedAt } });
    }
    if (changed.count === 1) await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_RECOVERY", entityId: input.recoveryEnvelopeId, summary: "Verified a school-controlled vault recovery arrangement.", metadata: { verifiedRecoveryCount: verified } });
    return { verifiedRecoveryCount: verified, vaultActive: verified >= 2 };
  }, { isolationLevel: "Serializable" });
}

export async function requireAuthorizedVaultDevice(actor: AuditActor, deviceId: string | null) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only a designated Principal can use the current Contact Vault.");
  if (!deviceId) throw new ApiError(401, "An authorized vault device is required.");
  const device = await prisma.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
  if (!device) throw new ApiError(403, "This device is not authorized for the school vault.");
  const active = await prisma.vaultDevice.updateMany({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, data: { lastActiveAt: new Date() } });
  if (active.count !== 1) throw new ApiError(403, "This device is no longer authorized.");
  return device;
}


// Do not revoke the last approved device: recovery-driven enrollment is not yet available.
export async function revokeVaultDevice(actor: AuditActor, deviceId: string) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can revoke a vault device.");
  await requireRecentAuthentication(actor);
  try {
    return await prisma.$transaction(async (tx) => {
      const device = await tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId }, select: { id: true, status: true, revokedAt: true } });
      if (!device) throw new ApiError(404, "Vault device not found.");
      if (device.status === "REVOKED") return { id: device.id, revoked: true };
      if (device.status !== "APPROVED") throw new ApiError(409, "Only approved devices can be revoked.");
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { activeKeyVersion: true } });
      if (!vault) throw new ApiError(409, "Vault not initialized.");
      const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true } });
      if (!key) throw new ApiError(409, "The current vault key is unavailable.");
      const otherDevices = await tx.vaultDevice.findMany({ where: { schoolId: actor.schoolId, id: { not: device.id }, status: "APPROVED", revokedAt: null }, select: { id: true, userId: true } });
      const envelopes = await tx.vaultDeviceKeyEnvelope.findMany({ where: { schoolId: actor.schoolId, keyVersionId: key.id, deviceId: { in: otherDevices.map(d => d.id) } }, select: { deviceId: true } });
      const owners = await tx.membership.findMany({ where: { schoolId: actor.schoolId, isActive: true, userId: { in: otherDevices.map(d => d.userId) } }, select: { userId: true, role: true, designation: true } });
      if (!otherDevices.some(d => envelopes.some(e => e.deviceId === d.id) && owners.some(o => o.userId === d.userId && canOwnSchoolVault(o)))) {
        throw new ApiError(409, "Cannot revoke the last usable Principal device until a replacement is authorized.");
      }
      const changed = await tx.vaultDevice.updateMany({ where: { id: device.id, schoolId: actor.schoolId, status: "APPROVED", revokedAt: null }, data: { status: "REVOKED", revokedAt: new Date() } });
      if (changed.count !== 1) throw new ApiError(409, "Device changed. Refresh and retry.");
      await tx.vaultDeviceKeyEnvelope.deleteMany({ where: { schoolId: actor.schoolId, deviceId: device.id } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "DISABLE", entityType: "VAULT_DEVICE", entityId: device.id, summary: "Revoked a school vault device." });
      return { id: device.id, revoked: true };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (safeDatabaseError(error)?.status === 409) throw new ApiError(409, "Vault device state changed. Refresh and retry.");
    throw error;
  }
}
