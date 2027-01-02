import { Prisma } from "@/generated/prisma/client";
import { moduleRotationCounts, activateModuleRotation } from "./module-contact-rotation.service";

import { canOwnSchoolVault, requireRecentAuthentication } from "./privacy-policy";
import { requireCurrentVaultDevice } from "./vault-authorization";
import { requireAuthorizedVaultDevice } from "./vault.service";
import { vaultDevicePublicJwkSchema } from "./vault-device-enrollment-core";
import {
  confirmVaultRotationBatchSchema,
  finishVaultKeyRotationSchema,
  rotationHasExactDeviceCoverage,
  rotationReady,
  stageVaultKeyRotationSchema,
  startVaultKeyRotationSchema,
} from "./vault-key-rotation-core";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { safeDatabaseError } from "@/lib/database-error";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

type RotationCounts = { totalRecords: number; readyRecords: number; incompatibleRecords: number };
type RotationDb = Pick<Prisma.TransactionClient, "$queryRaw">;

async function rotationCounts(db: RotationDb, schoolId: string, activeVersion: number, pendingKeyVersionId: string): Promise<RotationCounts> {
  const rows = await db.$queryRaw<RotationCounts[]>(Prisma.sql`
    SELECT
      (SELECT COUNT(*)::int FROM "EncryptedStudentData" e
        WHERE e."schoolId" = ${schoolId} AND e."category" = 'CONTACT') AS "totalRecords",
      (SELECT COUNT(*)::int FROM "EncryptedStudentData" e
        JOIN "VaultKeyRotationRecord" r
          ON r."schoolId" = e."schoolId" AND r."recordId" = e."id"
         AND r."keyVersionId" = ${pendingKeyVersionId}
         AND r."sourceUpdatedAt" = e."updatedAt"
         AND r."sourceKeyVersion" = e."keyVersion"
         AND r."verifiedAt" IS NOT NULL
        WHERE e."schoolId" = ${schoolId} AND e."category" = 'CONTACT'
          AND e."keyVersion" = ${activeVersion}) AS "readyRecords",
      (SELECT COUNT(*)::int FROM "EncryptedStudentData" e
        WHERE e."schoolId" = ${schoolId} AND e."category" = 'CONTACT'
          AND e."keyVersion" <> ${activeVersion}) AS "incompatibleRecords"
  `);
  const student = rows[0] ?? { totalRecords: 0, readyRecords: 0, incompatibleRecords: 0 };
  const other = await moduleRotationCounts(db, schoolId, activeVersion, pendingKeyVersionId);
  return { totalRecords: student.totalRecords + other.totalRecords, readyRecords: student.readyRecords + other.readyRecords, incompatibleRecords: student.incompatibleRecords + other.incompatibleRecords };
}

async function approvedPrincipalDevices(db: Pick<Prisma.TransactionClient, "vaultDevice" | "membership">, schoolId: string) {
  const devices = await db.vaultDevice.findMany({
    where: { schoolId, status: "APPROVED", revokedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, userId: true, name: true, platform: true, publicKeyJwk: true, publicKeyFingerprint: true },
  });
  const owners = await db.membership.findMany({
    where: { schoolId, isActive: true, userId: { in: devices.map((item) => item.userId) } },
    select: { userId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true },
  });
  return devices.filter((device) => owners.some((owner) => owner.userId === device.userId && canOwnSchoolVault(owner)));
}

async function assertRotationActor(actor: AuditActor, deviceId: string | null) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can rotate the Contact Vault key.");
  return requireAuthorizedVaultDevice(actor, deviceId);
}

export async function vaultKeyRotationStatus(actor: AuditActor, deviceId: string | null) {
  const device = await assertRotationActor(actor, deviceId);
  const [vault, pending, devices] = await Promise.all([
    prisma.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } }),
    prisma.vaultKeyVersion.findFirst({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" }, orderBy: { version: "desc" }, select: { id: true, version: true, status: true } }),
    approvedPrincipalDevices(prisma, actor.schoolId),
  ]);
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault must be active before rotating its key.");
  const moduleCounts = await moduleRotationCounts(prisma, actor.schoolId, vault.activeKeyVersion, pending?.id ?? null);
  const totalRecords = await prisma.encryptedStudentData.count({ where: { schoolId: actor.schoolId, category: "CONTACT" } });
  const incompatibleRecords = await prisma.encryptedStudentData.count({ where: { schoolId: actor.schoolId, category: "CONTACT", keyVersion: { not: vault.activeKeyVersion } } });
  if (!pending) {
    return {
      activeKeyVersion: vault.activeKeyVersion,
      totalRecords: totalRecords + moduleCounts.totalRecords,
      incompatibleRecords: incompatibleRecords + moduleCounts.incompatibleRecords,
      currentDeviceId: device.id,
      devices: devices.map((item) => ({ ...item, publicKeyJwk: vaultDevicePublicJwkSchema.parse(item.publicKeyJwk) })),
      pending: null,
    };
  }
  const [counts, verifiedRecoveryCopies] = await Promise.all([
    rotationCounts(prisma, actor.schoolId, vault.activeKeyVersion, pending.id),
    prisma.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: pending.id, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
  ]);
  return {
    activeKeyVersion: vault.activeKeyVersion,
    totalRecords: counts.totalRecords,
    incompatibleRecords: counts.incompatibleRecords,
    currentDeviceId: device.id,
    devices: devices.map((item) => ({ ...item, publicKeyJwk: vaultDevicePublicJwkSchema.parse(item.publicKeyJwk) })),
    pending: {
      version: pending.version,
      readyRecords: counts.readyRecords,
      verifiedRecoveryCopies,
      readyToActivate: rotationReady({ ...counts, verifiedRecoveryCopies }),
    },
  };
}

export async function startVaultKeyRotation(actor: AuditActor, deviceId: string | null, value: unknown) {
  const device = await assertRotationActor(actor, deviceId);
  await requireRecentAuthentication(actor);
  const input = startVaultKeyRotationSchema.parse(value);
  try {
    return await prisma.$transaction(async (tx) => {
      await requireCurrentVaultDevice(tx, actor, device.id);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
      if (input.currentKeyVersion !== vault.activeKeyVersion) throw new ApiError(409, "The active vault key changed. Reload and retry.");
      if (await tx.vaultKeyVersion.findFirst({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" }, select: { id: true } })) throw new ApiError(409, "A Contact Vault key rotation is already in progress.");
      const activeKey = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
      if (!activeKey || activeKey.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
      const currentDevice = await tx.vaultDevice.findFirst({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
      if (!currentDevice) throw new ApiError(403, "This browser is no longer authorized.");
      const currentEnvelope = await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: currentDevice.id, keyVersionId: activeKey.id } }, select: { id: true } });
      if (!currentEnvelope) throw new ApiError(403, "This browser has no active vault-key envelope.");
      const verifiedRecoveryCopies = await tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: activeKey.id, verifiedAt: { not: null }, proofCommitment: { not: null } } });
      if (verifiedRecoveryCopies < 2) throw new ApiError(409, "Verify two active recovery copies before rotating the vault key.");
      const incompatibleRecords = await tx.encryptedStudentData.count({ where: { schoolId: actor.schoolId, category: "CONTACT", keyVersion: { not: vault.activeKeyVersion } } });
      const moduleCounts = await moduleRotationCounts(tx, actor.schoolId, vault.activeKeyVersion, null);
      if (incompatibleRecords || moduleCounts.incompatibleRecords) throw new ApiError(409, "Some encrypted contacts are not on the active key version. Repair them before rotation.");
      const devices = await approvedPrincipalDevices(tx, actor.schoolId);
      if (!rotationHasExactDeviceCoverage(devices, input.deviceEnvelopes)) throw new ApiError(409, "Every currently approved Principal device must receive the new key.");
      const highest = await tx.vaultKeyVersion.aggregate({ where: { schoolId: actor.schoolId, category: "CONTACT" }, _max: { version: true } });
      const version = Math.max(vault.activeKeyVersion, highest._max.version ?? 0) + 1;
      const pending = await tx.vaultKeyVersion.create({ data: { schoolId: actor.schoolId, category: "CONTACT", version, status: "PENDING", keyVerifier: input.keyVerifier }, select: { id: true, version: true } });
      await Promise.all(input.deviceEnvelopes.map((envelope) => tx.vaultDeviceKeyEnvelope.create({ data: { schoolId: actor.schoolId, deviceId: envelope.deviceId, keyVersionId: pending.id, wrappedKey: envelope.wrappedKey } })));
      const recovery = await Promise.all(input.recoveryEnvelopes.map((envelope) => tx.vaultRecoveryEnvelope.create({ data: { schoolId: actor.schoolId, keyVersionId: pending.id, ...envelope }, select: { id: true, label: true } })));
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "CREATE", entityType: "VAULT_KEY_ROTATION", entityId: pending.id, summary: "Started a resumable Contact Vault key rotation.", metadata: { fromVersion: vault.activeKeyVersion, toVersion: version, deviceCount: devices.length } });
      return { keyVersionId: pending.id, version: pending.version, recovery };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const safe = safeDatabaseError(error);
    if (safe) throw new ApiError(safe.status, safe.message);
    throw error;
  }
}

export async function vaultKeyRotationBatch(actor: AuditActor, deviceId: string | null) {
  const device = await assertRotationActor(actor, deviceId);
  const vault = await prisma.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
  const pending = await prisma.vaultKeyVersion.findFirst({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" }, orderBy: { version: "desc" }, select: { id: true, version: true } });
  if (!pending) throw new ApiError(404, "No Contact Vault key rotation is in progress.");
  const envelope = await prisma.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: pending.id } }, select: { wrappedKey: true } });
  if (!envelope) throw new ApiError(403, "This device has no pending vault-key envelope.");
  const records = await prisma.$queryRaw<Array<{ id: string; studentId: string; ciphertext: string; nonce: string; algorithm: string; formatVersion: number; keyVersion: number; updatedAt: Date }>>(Prisma.sql`
    SELECT e."id", e."studentId", e."ciphertext", e."nonce", e."algorithm", e."formatVersion", e."keyVersion", e."updatedAt"
    FROM "EncryptedStudentData" e
    WHERE e."schoolId" = ${actor.schoolId} AND e."category" = 'CONTACT'
      AND e."keyVersion" = ${vault.activeKeyVersion}
      AND NOT EXISTS (
        SELECT 1 FROM "VaultKeyRotationRecord" r
        WHERE r."schoolId" = e."schoolId" AND r."recordId" = e."id"
          AND r."keyVersionId" = ${pending.id}
          AND r."sourceUpdatedAt" = e."updatedAt"
          AND r."sourceKeyVersion" = e."keyVersion"
         AND r."verifiedAt" IS NOT NULL
      )
    ORDER BY e."id" ASC
    LIMIT 25
  `);
  const counts = await rotationCounts(prisma, actor.schoolId, vault.activeKeyVersion, pending.id);
  return { schoolId: actor.schoolId, activeKeyVersion: vault.activeKeyVersion, targetKeyVersion: pending.version, pendingWrappedKey: envelope.wrappedKey, records: records.map((record) => ({ ...record, updatedAt: record.updatedAt.toISOString() })), ...counts };
}

export async function stageVaultKeyRotation(actor: AuditActor, deviceId: string | null, value: unknown) {
  const device = await assertRotationActor(actor, deviceId);
  const input = stageVaultKeyRotationSchema.parse(value);
  try {
    const staged = await prisma.$transaction(async (tx) => {
      await requireCurrentVaultDevice(tx, actor, device.id);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
      const pending = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: input.targetKeyVersion } }, select: { id: true, status: true } });
      if (!pending || pending.status !== "PENDING") throw new ApiError(409, "The target vault key is no longer pending.");
      const currentDevice = await tx.vaultDevice.findFirst({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
      if (!currentDevice) throw new ApiError(403, "Device authorization changed.");
      const deviceEnvelope = await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: pending.id } }, select: { id: true } });
      if (!deviceEnvelope) throw new ApiError(403, "This device has no pending vault-key envelope.");
      const persisted = [];
      for (const record of input.records) {
        const sourceUpdatedAt = new Date(record.sourceUpdatedAt);
        const source = await tx.encryptedStudentData.findFirst({ where: { id: record.id, schoolId: actor.schoolId, studentId: record.studentId, category: "CONTACT", keyVersion: vault.activeKeyVersion, updatedAt: sourceUpdatedAt }, select: { id: true } });
        if (!source || record.sourceKeyVersion !== vault.activeKeyVersion) throw new ApiError(409, "An encrypted source record changed. Reload the rotation batch.");
        const saved = await tx.vaultKeyRotationRecord.upsert({
          where: { schoolId_keyVersionId_recordId: { schoolId: actor.schoolId, keyVersionId: pending.id, recordId: record.id } },
          create: { schoolId: actor.schoolId, keyVersionId: pending.id, recordId: record.id, studentId: record.studentId, category: "CONTACT", ciphertext: record.ciphertext, nonce: record.nonce, algorithm: record.algorithm, formatVersion: record.formatVersion, sourceKeyVersion: record.sourceKeyVersion, sourceUpdatedAt },
          update: { studentId: record.studentId, ciphertext: record.ciphertext, nonce: record.nonce, algorithm: record.algorithm, formatVersion: record.formatVersion, sourceKeyVersion: record.sourceKeyVersion, sourceUpdatedAt, verifiedAt: null },
        });
        persisted.push({ id: saved.recordId, studentId: saved.studentId, ciphertext: saved.ciphertext, nonce: saved.nonce, algorithm: saved.algorithm, formatVersion: saved.formatVersion, sourceKeyVersion: saved.sourceKeyVersion, sourceUpdatedAt: saved.sourceUpdatedAt.toISOString(), stagedUpdatedAt: saved.updatedAt.toISOString() });
      }
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_KEY_ROTATION", entityId: pending.id, summary: "Staged a revision-checked Contact Vault key-rotation batch.", metadata: { targetKeyVersion: input.targetKeyVersion, recordCount: input.records.length, deviceId: device.id } });
      return persisted;
    }, { isolationLevel: "Serializable" });
    return { records: staged };
  } catch (error) {
    if (safeDatabaseError(error)?.status === 409) throw new ApiError(409, "Encrypted records changed during rotation. Reload and continue.");
    throw error;
  }
}

export async function confirmVaultRotationBatch(actor: AuditActor, deviceId: string | null, value: unknown) {
  const device = await assertRotationActor(actor, deviceId);
  const input = confirmVaultRotationBatchSchema.parse(value);
  return prisma.$transaction(async tx => {
    await requireCurrentVaultDevice(tx, actor, device.id);
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
    const pending = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: input.targetKeyVersion } }, select: { id: true, status: true } });
    const currentDevice = await tx.vaultDevice.findFirst({ where: { id: device.id, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } });
    if (!vault || vault.status !== "ACTIVE" || !pending || pending.status !== "PENDING" || !currentDevice) throw new ApiError(409, "Rotation or device changed. Reload.");
    if (!await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: pending.id } }, select: { id: true } })) throw new ApiError(403, "Pending key envelope required.");
    for (const record of input.records) {
      if (record.sourceKeyVersion !== vault.activeKeyVersion || !await tx.encryptedStudentData.findFirst({ where: { id: record.id, schoolId: actor.schoolId, studentId: record.studentId, category: "CONTACT", keyVersion: record.sourceKeyVersion, updatedAt: new Date(record.sourceUpdatedAt) }, select: { id: true } })) throw new ApiError(409, "Source changed during verification.");
      const changed = await tx.vaultKeyRotationRecord.updateMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id, recordId: record.id, studentId: record.studentId, sourceUpdatedAt: new Date(record.sourceUpdatedAt), sourceKeyVersion: record.sourceKeyVersion, updatedAt: new Date(record.stagedUpdatedAt), ciphertext: record.ciphertext, nonce: record.nonce, algorithm: record.algorithm, formatVersion: record.formatVersion }, data: { verifiedAt: new Date() } });
      if (changed.count !== 1) throw new ApiError(409, "Staged ciphertext changed. Review the batch again.");
    }
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_KEY_ROTATION", entityId: pending.id, summary: "Recorded browser readback verification of staged encrypted contacts.", metadata: { recordCount: input.records.length, deviceId: device.id, targetKeyVersion: input.targetKeyVersion } });
    return { confirmed: input.records.length };
  }, { isolationLevel: "Serializable" });
}

export async function cancelVaultKeyRotation(actor: AuditActor, deviceId: string | null, value: unknown) {
  const device = await assertRotationActor(actor, deviceId);
  await requireRecentAuthentication(actor);
  const input = finishVaultKeyRotationSchema.parse(value);
  return prisma.$transaction(async (tx) => {
      await requireCurrentVaultDevice(tx, actor, device.id);
    const pending = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: input.targetKeyVersion } }, select: { id: true, status: true } });
    if (!pending || pending.status !== "PENDING") throw new ApiError(409, "The target vault key is no longer pending.");
    await tx.moduleContactRotation.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
    await tx.vaultKeyRotationRecord.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
    await tx.vaultDeviceKeyEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
    await tx.vaultRecoveryEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
    // Retain the version tombstone so delayed requests cannot target a reused number.
    await tx.vaultKeyVersion.update({ where: { id: pending.id }, data: { status: "RETIRED", retiredAt: new Date(), keyVerifier: null } });
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "DELETE", entityType: "VAULT_KEY_ROTATION", entityId: pending.id, summary: "Cancelled a pending Contact Vault key rotation; live encrypted records were unchanged.", metadata: { targetKeyVersion: input.targetKeyVersion, deviceId: device.id } });
    return { cancelled: true };
  }, { isolationLevel: "Serializable" });
}

export async function activateVaultKeyRotation(actor: AuditActor, deviceId: string | null, value: unknown) {
  const device = await assertRotationActor(actor, deviceId);
  await requireRecentAuthentication(actor);
  const input = finishVaultKeyRotationSchema.parse(value);
  try {
    return await prisma.$transaction(async (tx) => {
      await requireCurrentVaultDevice(tx, actor, device.id);
      const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
      if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
      const [activeKey, pending] = await Promise.all([
        tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } }),
        tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: input.targetKeyVersion } }, select: { id: true, version: true, status: true, keyVerifier: true } }),
      ]);
      if (!activeKey || activeKey.status !== "ACTIVE" || !pending || pending.status !== "PENDING" || !pending.keyVerifier) throw new ApiError(409, "The rotation key state changed. Reload before activation.");
      const devices = await approvedPrincipalDevices(tx, actor.schoolId);
      const pendingDeviceEnvelopes = await tx.vaultDeviceKeyEnvelope.findMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id, deviceId: { in: devices.map((item) => item.id) } }, select: { deviceId: true } });
      if (pendingDeviceEnvelopes.length !== devices.length || !pendingDeviceEnvelopes.some((item) => item.deviceId === device.id)) throw new ApiError(409, "Every approved Principal device must have the pending key before activation.");
      const verifiedRecoveryCopies = await tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: pending.id, verifiedAt: { not: null }, proofCommitment: { not: null } } });
      const counts = await rotationCounts(tx, actor.schoolId, vault.activeKeyVersion, pending.id);
      if (!rotationReady({ ...counts, verifiedRecoveryCopies })) throw new ApiError(409, "Stage every current encrypted record and verify two recovery copies before activation.");
      const changed = await tx.$executeRaw(Prisma.sql`
        UPDATE "EncryptedStudentData" e
        SET "ciphertext" = r."ciphertext", "nonce" = r."nonce", "algorithm" = r."algorithm",
            "formatVersion" = r."formatVersion", "keyVersion" = ${pending.version},
            "updatedAt" = GREATEST(CURRENT_TIMESTAMP, e."updatedAt" + INTERVAL '1 millisecond')
        FROM "VaultKeyRotationRecord" r
        WHERE r."schoolId" = ${actor.schoolId} AND r."keyVersionId" = ${pending.id}
          AND e."schoolId" = r."schoolId" AND e."id" = r."recordId"
          AND e."category" = 'CONTACT' AND e."keyVersion" = ${vault.activeKeyVersion}
          AND e."updatedAt" = r."sourceUpdatedAt" AND e."keyVersion" = r."sourceKeyVersion"
          AND r."verifiedAt" IS NOT NULL
      `);
      const moduleChanged = await activateModuleRotation(tx, actor.schoolId, activeKey.id, pending.id);
      const changedTotal = changed + moduleChanged;
      if (changedTotal !== counts.totalRecords) throw new ApiError(409, "Encrypted records changed during activation. Continue rotation and retry.");
      const activatedAt = new Date();
      // Both staging tables are disposable only after all live writes succeeded.
      await tx.moduleContactRotation.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
      await tx.vaultKeyRotationRecord.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });
      await tx.vaultDeviceKeyEnvelope.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: activeKey.id } });
      // Retired recovery envelopes are not eligible for normal recovery. Retain
      // them for school-controlled backup recovery; do not expose retired keys.
      // Live device envelopes for the retired key are still removed.
      await tx.vaultKeyVersion.update({ where: { id: activeKey.id }, data: { status: "RETIRED", retiredAt: activatedAt } });
      await tx.vaultKeyVersion.update({ where: { id: pending.id }, data: { status: "ACTIVE", activatedAt } });
      await tx.schoolVault.update({ where: { schoolId: actor.schoolId }, data: { activeKeyVersion: pending.version, keyVerifier: pending.keyVerifier, recoveryVerifiedAt: activatedAt } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "VAULT_KEY_ROTATION", entityId: pending.id, summary: "Activated a new Contact Vault key and retired the previous version.", metadata: { fromVersion: vault.activeKeyVersion, toVersion: pending.version, rotatedRecordCount: changedTotal, deviceCount: devices.length } });
      return { activeKeyVersion: pending.version, rotatedRecordCount: changedTotal };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (safeDatabaseError(error)?.status === 409) throw new ApiError(409, "Vault data changed during activation. Continue rotation and retry.");
    throw error;
  }
}
