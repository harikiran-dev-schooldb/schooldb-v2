import { createHash, createPublicKey, timingSafeEqual, type JsonWebKey as NodeJsonWebKey } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";

import { requireCurrentVaultPrincipal } from "./vault-authorization";
import { canonicalPublicKeyJwk, VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "./vault-contract";
import { approvalMatchesPendingDevice, approveVaultDeviceSchema, pendingRecoveryIdsMatch, regeneratePendingRecoverySchema, recoverVaultDeviceSchema, requestVaultDeviceSchema, rotateVaultRecoverySchema, vaultDevicePublicJwkSchema, vaultRecoveryEnvelopeSchema } from "./vault-device-enrollment-core";
import { canOwnSchoolVault, requireRecentAuthentication } from "./privacy-policy";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { safeDatabaseError } from "@/lib/database-error";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);
export const activateVaultSchema = z.object({
  keyVerifier: base64url.length(43),
  device: requestVaultDeviceSchema.extend({ wrappedKey: base64url.length(512) }),
  recoveryEnvelopes: z.array(vaultRecoveryEnvelopeSchema).length(2).refine((items) => new Set(items.map((item) => item.label.toLowerCase())).size === 2 && new Set(items.map(item => item.proofCommitment)).size === 2, "Recovery labels and proof commitments must be different."),
});

export function serverPublicKeyFingerprint(jwk: JsonWebKey) {
  return createHash("sha256").update(canonicalPublicKeyJwk(jwk)).digest("base64url");
}

export async function vaultSnapshot(schoolId: string, userId: string) {
  const [vault, devices, recovery] = await Promise.all([
    prisma.schoolVault.findUnique({ where: { schoolId }, select: { status: true, algorithm: true, formatVersion: true, activeKeyVersion: true, activatedAt: true, recoveryVerifiedAt: true } }),
    prisma.vaultDevice.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, platform: true, status: true, publicKeyJwk: true, publicKeyFingerprint: true, approvedAt: true, revokedAt: true, lastActiveAt: true, userId: true } }),
    prisma.vaultRecoveryEnvelope.findMany({ where: { schoolId, keyVersion: { status: { in: ["ACTIVE", "PENDING"] } } }, orderBy: { createdAt: "asc" }, select: { id: true, label: true, verifiedAt: true, createdAt: true, keyVersion: { select: { version: true } } } }),
  ]);
  return {
    vault,
    devices: devices.map((device) => ({ ...device, publicKeyJwk: device.status === "PENDING" && device.userId === userId ? vaultDevicePublicJwkSchema.parse(device.publicKeyJwk) : null })),
    recovery: recovery.filter(item => item.keyVersion.version === vault?.activeKeyVersion).map(item => ({ id: item.id, label: item.label, verifiedAt: item.verifiedAt, createdAt: item.createdAt })),
    currentUserDeviceIds: devices.filter((device) => device.userId === userId && device.status === "APPROVED").map((device) => device.id),
    currentUserPendingDeviceIds: devices.filter((device) => device.userId === userId && device.status === "PENDING").map((device) => device.id),
  };
}

export function validateDevicePublicKey(publicKeyJwk: JsonWebKey, fingerprint: string) {
  try {
    const key = createPublicKey({ key: publicKeyJwk as NodeJsonWebKey, format: "jwk" });
    if (key.asymmetricKeyDetails?.modulusLength !== 3072) throw new Error("Invalid modulus");
  } catch {
    throw new ApiError(400, "A valid 3072-bit RSA device public key is required.");
  }
  if (serverPublicKeyFingerprint(publicKeyJwk) !== fingerprint) throw new ApiError(400, "Device public-key fingerprint mismatch.");
}

function constantTimeTextEqual(expected: string, actual: string) {
  const expectedBytes = Buffer.from(expected, "utf8");
  const actualBytes = Buffer.from(actual, "utf8");
  return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes);
}

function recoveryProofMatches(commitment: string | null, proof: string) {
  return Boolean(commitment && constantTimeTextEqual(commitment, createHash("sha256").update(proof).digest("base64url")));
}

export async function activateContactVault(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) {
    throw new ApiError(403, "Only the school's designated Principal can activate the vault.");
  }
  await requireRecentAuthentication(actor);
  const input = activateVaultSchema.parse(value);
  validateDevicePublicKey(input.device.publicKeyJwk, input.device.publicKeyFingerprint);
  return prisma.$transaction(async (tx) => {
    const principal = await requireCurrentVaultPrincipal(tx, actor);
    if (await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { schoolId: true } })) throw new ApiError(409, "The school vault is already initialized.");
    const keyVersion = await tx.vaultKeyVersion.create({ data: { schoolId: actor.schoolId, category: "CONTACT", version: 1, status: "PENDING", keyVerifier: input.keyVerifier } });
    const device = await tx.vaultDevice.create({ data: { schoolId: actor.schoolId, userId: actor.userId, name: input.device.name, platform: input.device.platform, publicKeyJwk: input.device.publicKeyJwk, publicKeyFingerprint: input.device.publicKeyFingerprint, status: "APPROVED", approvedByUserId: actor.userId, approvedAt: new Date() } });
    await tx.schoolVault.create({ data: { schoolId: actor.schoolId, keyVerifier: input.keyVerifier, ownerMembershipId: principal.id } });
    await tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: keyVersion.id, wrappedKey: input.device.wrappedKey } });
    const recovery = await Promise.all(input.recoveryEnvelopes.map((envelope) => tx.vaultRecoveryEnvelope.create({ data: { schoolId: actor.schoolId, keyVersionId: keyVersion.id, ...envelope }, select: { id: true, label: true } })));
    const plaintextCount = await tx.student.count({ where: { schoolId: actor.schoolId, OR: [{ phone: { not: null } }, { alternatePhone: { not: null } }, { email: { not: null } }, { address: { not: null } }, { city: { not: null } }, { district: { not: null } }, { state: { not: null } }, { pincode: { not: null } }, { country: { not: null } }, { fatherPhone: { not: null } }, { fatherEmail: { not: null } }, { motherPhone: { not: null } }, { motherEmail: { not: null } }, { guardianPhone: { not: null } }, { doctorPhone: { not: null } }] } });
    await tx.schoolPrivacyPolicy.upsert({ where: { schoolId: actor.schoolId }, create: { schoolId: actor.schoolId, contactMigrationStatus: "BLOCKED" }, update: { contactMigrationStatus: "BLOCKED" } });
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "CREATE", entityType: "SCHOOL_VAULT", entityId: actor.schoolId, summary: "Initialized the school Contact Vault on its first authorized device.", metadata: { algorithm: VAULT_ALGORITHM, formatVersion: VAULT_FORMAT_VERSION, recoveryEnvelopeCount: recovery.length, plaintextStudentCount: plaintextCount } });
    return { deviceId: device.id, keyVersionId: keyVersion.id, recovery, plaintextStudentCount: plaintextCount };
  });
}

export async function requestVaultDevice(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can request a vault device.");
  await requireRecentAuthentication(actor);
  const input = requestVaultDeviceSchema.parse(value);
  validateDevicePublicKey(input.publicKeyJwk, input.publicKeyFingerprint);
  try {
    return await prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "Activate the school vault before adding another device.");
      const existing = await tx.vaultDevice.findUnique({ where: { schoolId_publicKeyFingerprint: { schoolId: actor.schoolId, publicKeyFingerprint: input.publicKeyFingerprint } }, select: { id: true, userId: true, status: true, revokedAt: true } });
      if (existing) {
        if (existing.userId === actor.userId && existing.status === "PENDING" && !existing.revokedAt) return { deviceId: existing.id, status: existing.status };
        throw new ApiError(409, "This device key is already registered and cannot be requested again.");
      }
      const device = await tx.vaultDevice.create({ data: { schoolId: actor.schoolId, userId: actor.userId, name: input.name, platform: input.platform, publicKeyJwk: input.publicKeyJwk, publicKeyFingerprint: input.publicKeyFingerprint, status: "PENDING" }, select: { id: true, status: true } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "CREATE", entityType: "VAULT_DEVICE_REQUEST", entityId: device.id, summary: "Requested approval for an additional Principal vault device." });
      return { deviceId: device.id, status: device.status };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const safe = safeDatabaseError(error);
    if (safe) throw new ApiError(safe.status, safe.message);
    throw error;
  }
}

export async function approveVaultDevice(actor: AuditActor, approverDeviceId: string | null, targetDeviceId: string, value: unknown) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can approve a vault device.");
  await requireRecentAuthentication(actor);
  if (!approverDeviceId) throw new ApiError(401, "An authorized vault device is required for approval.");
  const input = approveVaultDeviceSchema.parse(value);
  try {
    return await prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
      const approver = await tx.vaultDevice.findFirst({ where: { id: approverDeviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
      if (!approver) throw new ApiError(403, "This browser is not authorized to approve vault devices.");
      if (approver.id === targetDeviceId) throw new ApiError(409, "A pending device cannot approve itself.");
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
      if (vault.activeKeyVersion !== input.keyVersion) throw new ApiError(409, "The vault key changed. Unlock it again and retry.");
      if (await tx.vaultKeyVersion.findFirst({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" }, select: { id: true } })) throw new ApiError(409, "Finish or cancel the pending key rotation before approving another device.");
      const keyVersion = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
      if (!keyVersion || keyVersion.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
      const approverEnvelope = await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: approver.id, keyVersionId: keyVersion.id } }, select: { id: true } });
      if (!approverEnvelope) throw new ApiError(403, "This browser has no active vault-key envelope.");
      const target = await tx.vaultDevice.findFirst({ where: { id: targetDeviceId, schoolId: actor.schoolId, userId: actor.userId }, select: { id: true, status: true, revokedAt: true, publicKeyJwk: true, publicKeyFingerprint: true } });
      if (!target) throw new ApiError(404, "Pending vault device not found.");
      if (target.status !== "PENDING" || target.revokedAt) throw new ApiError(409, "This device request is no longer pending.");
      const parsedJwk = vaultDevicePublicJwkSchema.parse(target.publicKeyJwk);
      if (!approvalMatchesPendingDevice({ storedFingerprint: target.publicKeyFingerprint, calculatedFingerprint: serverPublicKeyFingerprint(parsedJwk), submittedFingerprint: input.publicKeyFingerprint })) {
        throw new ApiError(409, "Pending device identity changed. Do not approve it.");
      }
      await tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: target.id, keyVersionId: keyVersion.id, wrappedKey: input.wrappedKey } });
      const changed = await tx.vaultDevice.updateMany({ where: { id: target.id, schoolId: actor.schoolId, userId: actor.userId, status: "PENDING", revokedAt: null }, data: { status: "APPROVED", approvedByUserId: actor.userId, approvedAt: new Date() } });
      if (changed.count !== 1) throw new ApiError(409, "Device request changed. Refresh and retry.");
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "ENABLE", entityType: "VAULT_DEVICE", entityId: target.id, summary: "Approved an additional Principal vault device.", metadata: { approvedFromDeviceId: approver.id, keyVersion: input.keyVersion } });
      return { deviceId: target.id, status: "APPROVED" as const };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const safe = safeDatabaseError(error);
    if (safe) throw new ApiError(safe.status, safe.message);
    throw error;
  }
}

// Both readback and replacement use the same school-, principal-, device- and
// key-scoped transaction. Only the original pending key is accessible here.
async function pendingRecoveryContext(tx: Prisma.TransactionClient, actor: AuditActor, deviceId: string) {
  const membership = await tx.membership.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,isActive:true},select:{role:true,designation:true,isActive:true,isPrivacyAuthority:true}});
  if (!membership || !canOwnSchoolVault(membership)) throw new ApiError(403, "Principal authorization changed.");
  const recent = await tx.authenticationEvent.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,expiresAt:{gt:new Date()}},select:{id:true}});
  if (!recent) throw new ApiError(401, "Sign in again before resuming recovery.");
  const vault = await tx.schoolVault.findUnique({where:{schoolId:actor.schoolId},select:{status:true,activeKeyVersion:true,keyVerifier:true}});
  if (!vault || vault.status !== "PENDING_RECOVERY") throw new ApiError(409, "No pending initial recovery setup.");
  const key = await tx.vaultKeyVersion.findUnique({where:{schoolId_category_version:{schoolId:actor.schoolId,category:"CONTACT",version:vault.activeKeyVersion}},select:{id:true,status:true,keyVerifier:true}});
  if (!key || key.status !== "PENDING" || !key.keyVerifier || !constantTimeTextEqual(key.keyVerifier,vault.keyVerifier)) throw new ApiError(409, "Initial key is unavailable.");
  const device = await tx.vaultDevice.findFirst({where:{id:deviceId,schoolId:actor.schoolId,userId:actor.userId,status:"APPROVED",revokedAt:null},select:{id:true}});
  if (!device) throw new ApiError(403, "Use the original authorized Principal browser.");
  const envelope = await tx.vaultDeviceKeyEnvelope.findUnique({where:{schoolId_deviceId_keyVersionId:{schoolId:actor.schoolId,deviceId:device.id,keyVersionId:key.id}},select:{wrappedKey:true}});
  if (!envelope) throw new ApiError(403, "This browser has no initial key envelope.");
  const recovery = await tx.vaultRecoveryEnvelope.findMany({where:{schoolId:actor.schoolId,keyVersionId:key.id},orderBy:{label:"asc"},select:{id:true,label:true,ciphertext:true,nonce:true,salt:true,iterations:true}});
  if (recovery.length !== 2) throw new ApiError(409, "Both initial recovery arrangements are required.");
  return {vault,key,device,envelope,recovery};
}

export async function pendingVaultRecoveryOptions(actor: AuditActor, deviceId: string | null) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can resume recovery setup.");
  await requireRecentAuthentication(actor);
  if (!deviceId) throw new ApiError(401, "Use the browser that initialized this vault.");
  return prisma.$transaction(async tx => {
    await requireCurrentVaultPrincipal(tx, actor);
    const {vault,envelope,recovery}=await pendingRecoveryContext(tx,actor,deviceId);
    return {keyVersion:vault.activeKeyVersion,recovery,wrappedKey:envelope.wrappedKey};
  },{isolationLevel:"Serializable"});
}

export async function regeneratePendingVaultRecovery(actor: AuditActor, deviceId: string | null, value: unknown) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can regenerate pending recovery codes.");
  await requireRecentAuthentication(actor);
  if (!deviceId) throw new ApiError(401, "Use the browser that initialized this vault.");
  const parsed=regeneratePendingRecoverySchema.safeParse(value);
  if (!parsed.success) throw new ApiError(400,"Two verified replacement copies and the current recovery IDs are required.");
  const input=parsed.data;
  const limit=await consumeRateLimit("vault-pending-recovery",`${actor.schoolId}:${actor.userId}`,5,15*60*1000);
  if (!limit.allowed) throw new ApiError(429,"Too many recovery attempts. Wait before trying again.");
  if (!input.replacementRecoveryEnvelopes.every((item,index)=>recoveryProofMatches(item.proofCommitment,input.replacementProofs[index]))) throw new ApiError(400,"Both new recovery copies must be verified.");
  try {
    return await prisma.$transaction(async tx=>{
    await requireCurrentVaultPrincipal(tx, actor);
      const {vault,key,device,recovery}=await pendingRecoveryContext(tx,actor,deviceId);
      if (vault.activeKeyVersion!==input.keyVersion || !constantTimeTextEqual(vault.keyVerifier,input.keyVerifier)) throw new ApiError(409,"The initial vault key did not match. Restart regeneration.");
      if (!pendingRecoveryIdsMatch(input.expectedRecoveryIds,recovery.map(item=>item.id))) throw new ApiError(409,"Recovery copies changed. Restart regeneration.");
      const removed=await tx.vaultRecoveryEnvelope.deleteMany({where:{schoolId:actor.schoolId,keyVersionId:key.id,id:{in:input.expectedRecoveryIds}}});
      if (removed.count!==2) throw new ApiError(409,"Recovery copies changed. Restart regeneration.");
      const verifiedAt=new Date();
      const replacements=await Promise.all(input.replacementRecoveryEnvelopes.map(item=>tx.vaultRecoveryEnvelope.create({data:{schoolId:actor.schoolId,keyVersionId:key.id,...item,verifiedAt},select:{id:true,label:true}})));
      await tx.vaultKeyVersion.update({where:{id:key.id},data:{status:"ACTIVE",activatedAt:verifiedAt}});
      await tx.schoolVault.update({where:{schoolId:actor.schoolId},data:{status:"ACTIVE",activatedAt:verifiedAt,recoveryVerifiedAt:verifiedAt}});
      await writeAuditLog(tx,{actor,module:"SYSTEM",action:"UPDATE",entityType:"VAULT_RECOVERY",entityId:actor.schoolId,summary:"Replaced pending recovery copies and activated the existing Contact Vault after both new copies were verified.",metadata:{deviceId:device.id,keyVersion:input.keyVersion,replacedRecoveryCount:removed.count}});
      return {recovery:replacements,vaultActive:true};
    },{isolationLevel:"Serializable"});
  } catch(error) {
    const safe=safeDatabaseError(error);
    if(safe) throw new ApiError(safe.status,safe.message);
    throw error;
  }
}

export async function vaultRecoveryOptions(actor: AuditActor) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can recover a vault device.");
  await requireRecentAuthentication(actor);
  const vault = await prisma.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
  const key = await prisma.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
  if (!key || key.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
  const recovery = await prisma.vaultRecoveryEnvelope.findMany({
    where: { schoolId: actor.schoolId, keyVersionId: key.id, verifiedAt: { not: null }, proofCommitment: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, label: true, ciphertext: true, nonce: true, salt: true, iterations: true },
  });
  if (!recovery.length) throw new ApiError(409, "No verified recovery arrangement is available.");
  return { keyVersion: vault.activeKeyVersion, recovery };
}

export async function recoverVaultDevice(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can recover a vault device.");
  await requireRecentAuthentication(actor);
  const limit = await consumeRateLimit("vault-device-recovery", `${actor.schoolId}:${actor.userId}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) throw new ApiError(429, "Too many recovery attempts. Wait before trying again.");
  const input = recoverVaultDeviceSchema.parse(value);
  if (!input.replacementRecoveryEnvelopes.every((item, index) => recoveryProofMatches(item.proofCommitment, input.replacementProofs[index]))) throw new ApiError(400, "Verify both replacement recovery copies before recovering the device.");
  validateDevicePublicKey(input.device.publicKeyJwk, input.device.publicKeyFingerprint);
  try {
    return await prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true, keyVerifier: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
      if (vault.activeKeyVersion !== input.keyVersion) throw new ApiError(409, "The vault key changed. Restart recovery.");
      if (!constantTimeTextEqual(vault.keyVerifier, input.keyVerifier)) throw new ApiError(400, "Recovery verification failed.");
      const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
      if (!key || key.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
      const pendingKeys = await tx.vaultKeyVersion.findMany({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING", id: { not: key.id } }, select: { id: true } });
      const pendingIds = pendingKeys.map(item => item.id);
      await tx.moduleContactRotation.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: { in: pendingIds } } });
      await tx.vaultKeyRotationRecord.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: { in: pendingIds } } });
      await tx.vaultDeviceKeyEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: { in: pendingIds } } });
      await tx.vaultRecoveryEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: { in: pendingIds } } });
      const cancelledRotations = await tx.vaultKeyVersion.updateMany({ where: { schoolId: actor.schoolId, id: { in: pendingIds } }, data: { status: "RETIRED", retiredAt: new Date(), keyVerifier: null } });
      const recovery = await tx.vaultRecoveryEnvelope.findFirst({ where: { id: input.recoveryEnvelopeId, schoolId: actor.schoolId, keyVersionId: key.id, verifiedAt: { not: null } }, select: { id: true, proofCommitment: true } });
      if (!recovery || !recoveryProofMatches(recovery.proofCommitment, input.proof)) throw new ApiError(400, "Recovery code proof did not match.");
      const duplicate = await tx.vaultDevice.findUnique({ where: { schoolId_publicKeyFingerprint: { schoolId: actor.schoolId, publicKeyFingerprint: input.device.publicKeyFingerprint } }, select: { id: true } });
      if (duplicate) throw new ApiError(409, "This recovery device key is already registered. Restart recovery.");
      const device = await tx.vaultDevice.create({ data: { schoolId: actor.schoolId, userId: actor.userId, name: input.device.name, platform: input.device.platform, publicKeyJwk: input.device.publicKeyJwk, publicKeyFingerprint: input.device.publicKeyFingerprint, status: "APPROVED", approvedByUserId: actor.userId, approvedAt: new Date() }, select: { id: true } });
      await tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: key.id, wrappedKey: input.device.wrappedKey } });
      const previousDevices = await tx.vaultDevice.findMany({ where: { schoolId: actor.schoolId, id: { not: device.id }, status: "APPROVED", revokedAt: null }, select: { id: true } });
      if (previousDevices.length) {
        await tx.vaultDevice.updateMany({ where: { schoolId: actor.schoolId, id: { in: previousDevices.map((item) => item.id) }, status: "APPROVED", revokedAt: null }, data: { status: "REVOKED", revokedAt: new Date() } });
        await tx.vaultDeviceKeyEnvelope.deleteMany({ where: { schoolId: actor.schoolId, deviceId: { in: previousDevices.map((item) => item.id) } } });
      }
      const cancelled = await tx.vaultDevice.updateMany({ where: { schoolId: actor.schoolId, userId: actor.userId, id: { not: device.id }, status: "PENDING", revokedAt: null }, data: { status: "REVOKED", revokedAt: new Date() } });
      await tx.vaultRecoveryEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: key.id } });
      const replacementRecovery = await Promise.all(input.replacementRecoveryEnvelopes.map((envelope) => tx.vaultRecoveryEnvelope.create({ data: { schoolId: actor.schoolId, keyVersionId: key.id, ...envelope, verifiedAt: new Date() }, select: { id: true, label: true } })));
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { recoveryVerifiedAt: new Date() } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "ENABLE", entityType: "VAULT_DEVICE", entityId: device.id, summary: "Recovered Contact Vault access onto a replacement Principal device and revoked all previous devices.", metadata: { keyVersion: input.keyVersion, revokedApprovedDeviceCount: previousDevices.length, cancelledPendingDeviceCount: cancelled.count, cancelledKeyRotationCount: cancelledRotations.count, rotatedRecoveryEnvelopeCount: replacementRecovery.length } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_RECOVERY", entityId: actor.schoolId, summary: "Rotated recovery arrangements after device recovery; replacement copies were verified before switching." });
      return { deviceId: device.id, recovery: replacementRecovery };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const safe = safeDatabaseError(error);
    if (safe) throw new ApiError(safe.status, safe.message);
    throw error;
  }
}

export async function rotateVaultRecovery(actor: AuditActor, deviceId: string | null, value: unknown) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can replace vault recovery copies.");
  await requireRecentAuthentication(actor);
  if (!deviceId) throw new ApiError(401, "An authorized vault device is required.");
  if (deviceId.length > 128) throw new ApiError(400, "Invalid vault device.");
  const input = rotateVaultRecoverySchema.parse(value);
  if (!input.replacementRecoveryEnvelopes.every((item, index) => recoveryProofMatches(item.proofCommitment, input.replacementProofs[index]))) throw new ApiError(400, "Verify both replacement recovery copies before replacing old copies.");
  try {
    return await prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true, keyVerifier: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
      if (await tx.vaultKeyVersion.findFirst({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" }, select: { id: true } })) throw new ApiError(409, "Finish or cancel the pending key rotation before replacing active recovery copies.");
      if (vault.activeKeyVersion !== input.keyVersion) throw new ApiError(409, "The vault key changed. Unlock it again and retry.");
      if (!constantTimeTextEqual(vault.keyVerifier, input.keyVerifier)) throw new ApiError(400, "The authorized device did not unlock the active vault key.");
      const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
      if (!key || key.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
      const device = await tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
      if (!device) throw new ApiError(403, "This browser is not authorized to replace recovery copies.");
      const envelope = await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: key.id } }, select: { id: true } });
      if (!envelope) throw new ApiError(403, "This browser has no active vault-key envelope.");
      await tx.vaultRecoveryEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: key.id } });
      const replacementRecovery = await Promise.all(input.replacementRecoveryEnvelopes.map((replacement) => tx.vaultRecoveryEnvelope.create({ data: { schoolId: actor.schoolId, keyVersionId: key.id, ...replacement, verifiedAt: new Date() }, select: { id: true, label: true } })));
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { recoveryVerifiedAt: new Date() } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_RECOVERY", entityId: actor.schoolId, summary: "Replaced vault recovery arrangements from an authorized Principal device; both copies were verified before switching.", metadata: { deviceId: device.id, keyVersion: input.keyVersion } });
      return { recovery: replacementRecovery };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const safe = safeDatabaseError(error);
    if (safe) throw new ApiError(safe.status, safe.message);
    throw error;
  }
}

export async function verifyRecoveryEnvelope(actor: AuditActor, value: unknown) {
  if (!canOwnSchoolVault(actor)) {
    throw new ApiError(403, "Only the school's designated Principal can verify vault recovery.");
  }
  await requireRecentAuthentication(actor);
  const input = z.object({ recoveryEnvelopeId: z.string().min(1), keyVerifier: base64url.length(43), proof: base64url.length(43).optional() }).parse(value);
  return prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId } });
    if (!vault) throw new ApiError(400, "Recovery verification failed.");
    if (vault.status === "LOCKED") throw new ApiError(409, "The vault is locked.");
    const envelope = await tx.vaultRecoveryEnvelope.findFirst({
      where: { id: input.recoveryEnvelopeId, schoolId: actor.schoolId },
      select: { id: true, keyVersionId: true, proofCommitment: true, keyVersion: { select: { version: true, status: true, keyVerifier: true } } },
    });
    if (!envelope) throw new ApiError(404, "Recovery envelope not found.");
    if (envelope.keyVersion.status !== "PENDING" && envelope.keyVersion.status !== "ACTIVE") throw new ApiError(409, "This recovery copy belongs to an inactive key.");
    if (envelope.keyVersion.status === "ACTIVE" && envelope.keyVersion.version !== vault.activeKeyVersion) throw new ApiError(409, "This recovery copy is not for the active vault key.");
    const expectedVerifier = envelope.keyVersion.keyVerifier ?? (envelope.keyVersion.version === vault.activeKeyVersion ? vault.keyVerifier : null);
    if (!expectedVerifier || !constantTimeTextEqual(expectedVerifier, input.keyVerifier)) throw new ApiError(400, "Recovery verification failed.");
    if (envelope.proofCommitment) {
      if (!input.proof) throw new ApiError(400, "The recovery copy proof is required.");
      if (!recoveryProofMatches(envelope.proofCommitment, input.proof)) throw new ApiError(400, "Recovery copy proof did not match.");
    }
    const where = { id: envelope.id, schoolId: actor.schoolId, keyVersionId: envelope.keyVersionId };
    const changed = await tx.vaultRecoveryEnvelope.updateMany({ where: { ...where, verifiedAt: null }, data: { verifiedAt: new Date() } });
    const verified = await tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: envelope.keyVersionId, verifiedAt: { not: null } } });
    const activatesInitialVault = verified >= 2 && vault.status === "PENDING_RECOVERY" && envelope.keyVersion.status === "PENDING" && envelope.keyVersion.version === vault.activeKeyVersion;
    const refreshesActiveRecovery = verified >= 2 && envelope.keyVersion.status === "ACTIVE" && envelope.keyVersion.version === vault.activeKeyVersion;
    if (activatesInitialVault || refreshesActiveRecovery) {
      const activatedAt = new Date();
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { ...(activatesInitialVault ? { status: "ACTIVE" as const, activatedAt } : {}), recoveryVerifiedAt: activatedAt } });
      if (activatesInitialVault) await tx.vaultKeyVersion.update({ where: { id: envelope.keyVersionId }, data: { status: "ACTIVE", activatedAt } });
    }
    if (changed.count === 1) await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_RECOVERY", entityId: input.recoveryEnvelopeId, summary: "Verified a school-controlled vault recovery arrangement.", metadata: { verifiedRecoveryCount: verified, keyVersion: envelope.keyVersion.version } });
    return { verifiedRecoveryCount: verified, vaultActive: vault.status === "ACTIVE" || activatesInitialVault, keyVersion: envelope.keyVersion.version, keyReady: verified >= 2 };
  }, { isolationLevel: "Serializable" });
}

export async function requireAuthorizedVaultDevice(actor: AuditActor, deviceId: string | null) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only a designated Principal can use the current Contact Vault.");
  if (!deviceId) throw new ApiError(401, "An authorized vault device is required.");
  const device = await prisma.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
  if (!device) throw new ApiError(403, "This browser is not authorized for the school vault. Use an approved Principal browser, or request this browser under Private Data Vault and approve it from an authorized browser. If all approved browsers are lost, use offline recovery. Do not clear browser data.");
  const active = await prisma.vaultDevice.updateMany({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, data: { lastActiveAt: new Date() } });
  if (active.count !== 1) throw new ApiError(403, "This browser is no longer authorized. Refresh Privacy & Security and use an approved Principal browser. Do not clear browser data.");
  return device;
}


// Do not revoke the last approved device: recovery-driven enrollment is not yet available.
export async function revokeVaultDevice(actor: AuditActor, deviceId: string) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can revoke a vault device.");
  await requireRecentAuthentication(actor);
  try {
    return await prisma.$transaction(async (tx) => {
    await requireCurrentVaultPrincipal(tx, actor);
      const device = await tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId }, select: { id: true, status: true, revokedAt: true } });
      if (!device) throw new ApiError(404, "Vault device not found.");
      if (device.status === "REVOKED") return { id: device.id, revoked: true };
      if (device.status === "PENDING") {
        const changed = await tx.vaultDevice.updateMany({ where: { id: device.id, schoolId: actor.schoolId, status: "PENDING", revokedAt: null }, data: { status: "REVOKED", revokedAt: new Date() } });
        if (changed.count !== 1) throw new ApiError(409, "Device request changed. Refresh and retry.");
        await writeAuditLog(tx, { actor, module: "SYSTEM", action: "DISABLE", entityType: "VAULT_DEVICE_REQUEST", entityId: device.id, summary: "Cancelled a pending school vault device request." });
        return { id: device.id, revoked: true };
      }
      if (device.status !== "APPROVED") throw new ApiError(409, "Only approved devices can be revoked.");
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { activeKeyVersion: true } });
      if (!vault) throw new ApiError(409, "Vault not initialized.");
      const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true } });
      if (!key) throw new ApiError(409, "The current vault key is unavailable.");
      const otherDevices = await tx.vaultDevice.findMany({ where: { schoolId: actor.schoolId, id: { not: device.id }, status: "APPROVED", revokedAt: null }, select: { id: true, userId: true } });
      const envelopes = await tx.vaultDeviceKeyEnvelope.findMany({ where: { schoolId: actor.schoolId, keyVersionId: key.id, deviceId: { in: otherDevices.map(d => d.id) } }, select: { deviceId: true } });
      const owners = await tx.membership.findMany({ where: { schoolId: actor.schoolId, isActive: true, userId: { in: otherDevices.map(d => d.userId) } }, select: { userId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true } });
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
