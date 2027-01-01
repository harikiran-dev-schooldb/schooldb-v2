import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/audit";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import type { requireMembership } from "@/lib/auth";
import { requireCurrentVaultDevice } from "./vault-authorization";
import { moduleContactType, MODULE_CONTACT_SOURCE_COLUMNS, type ModuleContactType } from "./module-contact-core";

type Actor = Awaited<ReturnType<typeof requireMembership>>;
export const moduleVaultScope = z.object({ type: moduleContactType, sourceId: z.string().min(1).max(100) }).strict();
export const moduleVaultWrite = moduleVaultScope.extend({
  id: z.string().uuid(), expectedUpdatedAt: z.string().datetime().nullable(), keyVersion: z.number().int().positive(),
  ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000), nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/),
  formatVersion: z.literal(1),
}).strict();

async function context(tx: Prisma.TransactionClient, actor: Actor, deviceId: string) {
  await requireSensitiveSession(actor, tx);
  return requireCurrentVaultDevice(tx, actor, deviceId);
}
async function source(tx: Prisma.TransactionClient, schoolId: string, type: ModuleContactType, id: string) {
  // Type is validated at the HTTP boundary and by every exported function.
  const table = Prisma.raw(`"${moduleContactType.parse(type)}"`);
  const [row] = await tx.$queryRaw<Array<{ id: string; updatedAt: Date }>>(Prisma.sql`SELECT id, "updatedAt" FROM ${table} WHERE "schoolId"=${schoolId} AND id=${id}`);
  if (!row) throw new ApiError(404, "Record not found in this school.");
  return row;
}

export async function readModuleVault(actor: Actor, deviceId: string, value: unknown) {
  const input = moduleVaultScope.parse(value);
  return prisma.$transaction(async tx => {
    const key = await context(tx, actor, deviceId);
    await source(tx, actor.schoolId, input.type, input.sourceId);
    const record = await tx.encryptedModuleContact.findFirst({ where: { schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[input.type]]: input.sourceId } });
    if (record && (record.keyVersionId !== key.keyVersionId || record.formatVersion !== 1)) throw new ApiError(409, "Vault copy uses a different key or format. Finish recovery/rotation first.");
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UNLOCK", entityType: "ENCRYPTED_MODULE_CONTACT", entityId: input.sourceId,
      summary: "Read encrypted module contact ciphertext in approved Principal browser.", metadata: { type: input.type, deviceId, keyVersion: key.keyVersion } });
    return { schoolId: actor.schoolId, ...input, keyVersion: key.keyVersion,
      id: record?.id ?? randomUUID(), ciphertext: record?.ciphertext ?? null, nonce: record?.nonce ?? null,
      formatVersion: 1, updatedAt: record?.updatedAt.toISOString() ?? null };
  }, { isolationLevel: "Serializable" });
}

export async function listModuleVault(actor: Actor, deviceId: string, type: ModuleContactType, after: string) {
  moduleContactType.parse(type);
  return prisma.$transaction(async tx => {
    const key = await context(tx, actor, deviceId);
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM ${Prisma.raw(`"${type}"`)} WHERE "schoolId"=${actor.schoolId} AND id>${after} ORDER BY id LIMIT 26`);
    return { schoolId: actor.schoolId, keyVersion: key.keyVersion, type, records: rows.slice(0, 25), nextCursor: rows.length > 25 ? rows[24].id : null };
  }, { isolationLevel: "Serializable" });
}

export async function writeModuleVault(actor: Actor, deviceId: string, value: unknown) {
  const input = moduleVaultWrite.parse(value);
  return prisma.$transaction(async tx => {
    const key = await context(tx, actor, deviceId);
    if (key.keyVersion !== input.keyVersion || await tx.vaultKeyVersion.count({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" } })) throw new ApiError(409, "Key changed or rotation pending. Reload before editing.");
    const original = await source(tx, actor.schoolId, input.type, input.sourceId);
    const where = { schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[input.type]]: input.sourceId };
    const existing = await tx.encryptedModuleContact.findFirst({ where });
    if (existing) {
      if (existing.id !== input.id || existing.updatedAt.toISOString() !== input.expectedUpdatedAt || existing.keyVersionId !== key.keyVersionId) throw new ApiError(409, "Encrypted contact changed. Reload; your edit was not applied.");
      const changed = await tx.encryptedModuleContact.updateMany({ where: { ...where, id: input.id, updatedAt: existing.updatedAt, keyVersionId: key.keyVersionId },
        data: { ciphertext: input.ciphertext, nonce: input.nonce, verifiedAt: null,
          updatedAt: new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1)) } });
      if (changed.count !== 1) throw new ApiError(409, "Encrypted contact changed. Reload before editing.");
    } else {
      if (input.expectedUpdatedAt !== null) throw new ApiError(409, "Encrypted contact changed. Reload before editing.");
      await tx.encryptedModuleContact.create({ data: { ...where, id: input.id, keyVersionId: key.keyVersionId,
        ciphertext: input.ciphertext, nonce: input.nonce, formatVersion: 1, sourceUpdatedAt: original.updatedAt } });
    }
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "ENCRYPTED_MODULE_CONTACT", entityId: input.id,
      summary: "Saved browser-encrypted module contact; no plaintext received.", metadata: { type: input.type, sourceId: input.sourceId, deviceId, keyVersion: key.keyVersion } });
    const stored = await tx.encryptedModuleContact.findFirstOrThrow({ where });
    return { id: stored.id, schoolId: actor.schoolId, type: input.type, sourceId: input.sourceId, keyVersion: key.keyVersion,
      ciphertext: stored.ciphertext, nonce: stored.nonce, formatVersion: 1, updatedAt: stored.updatedAt.toISOString() };
  }, { isolationLevel: "Serializable" });
}
