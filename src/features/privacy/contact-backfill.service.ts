import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/audit";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import { requireCurrentVaultDevice } from "./vault-authorization";
import { SCHOOL_CONTACT_INVENTORY } from "./contact-inventory-core";
import { MODULE_CONTACT_SOURCE_COLUMNS, type ModuleContactType } from "./module-contact-core";
import { contactBackfillEnabled, type ContactBackfillType, type ContactBackfillInput } from "./contact-backfill-core";
import type { requireMembership } from "@/lib/auth";
import { revealContactResult } from "./server-contact-transform";

type Actor = Awaited<ReturnType<typeof requireMembership>>;
// All SQL identifiers come from the static, reviewed contact inventory.
function identifiers(type: ContactBackfillType) {
  const entry = SCHOOL_CONTACT_INVENTORY.find(row => row.table === type)!;
  return { table: Prisma.raw(`"${entry.table}"`), fields: entry.fields,
    present: Prisma.join(entry.fields.map(field => Prisma.sql`${Prisma.raw(`"${field}"`)} IS NOT NULL`), " OR ") };
}

async function authorize(tx: Prisma.TransactionClient, actor: Actor, deviceId: string) {
  if (!contactBackfillEnabled(process.env, actor.schoolId)) throw new ApiError(404, "Contact backfill is not enabled for this school.");
  await requireSensitiveSession(actor, tx);
  const key = await requireCurrentVaultDevice(tx, actor, deviceId);
  const [recovery, rotation] = await Promise.all([
    tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersionId: key.keyVersionId, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
    tx.vaultKeyVersion.count({ where: { schoolId: actor.schoolId, category: "CONTACT", status: "PENDING" } }),
  ]);
  if (recovery < 2 || rotation) throw new ApiError(409, "Verify two recovery copies and finish pending rotation before migration.");
  return key;
}

async function source(tx: Prisma.TransactionClient, schoolId: string, type: ContactBackfillType, sourceId: string) {
  const { table, fields, present } = identifiers(type);
  const columns = Prisma.join(fields.map(field => Prisma.raw(`"${field}"`)));
  const [row] = await tx.$queryRaw<Array<{ id: string; updatedAt: Date } & Record<string, unknown>>>(Prisma.sql`
    SELECT id, "updatedAt", ${columns} FROM ${table}
    WHERE "schoolId"=${schoolId} AND id=${sourceId} AND (${present})`);
  if (!row) throw new ApiError(404, "Contact source not found in this school.");
  const decoded = revealContactResult(type, row) as typeof row;
  const payload: Record<string, string> = {};
  for (const field of fields) {
    if (decoded[field] === null) continue;
    if (typeof decoded[field] !== "string") throw new ApiError(409, "Unexpected contact source format. Original retained.");
    payload[field] = decoded[field];
  }
  return { id: row.id, updatedAt: row.updatedAt, payload };
}

async function copy(tx: Prisma.TransactionClient, schoolId: string, type: ContactBackfillType, sourceId: string) {
  if (type === "Student") return tx.encryptedStudentData.findUnique({
    where: { schoolId_studentId_category: { schoolId, studentId: sourceId, category: "CONTACT" } },
    select: { id: true, ciphertext: true, nonce: true, keyVersion: true, updatedAt: true, formatVersion: true, algorithm: true },
  });
  const record = await tx.encryptedModuleContact.findFirst({ where: { schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[type]]: sourceId }, include: { keyVersion: { select: { version: true } } } });
  return record ? { id: record.id, ciphertext: record.ciphertext, nonce: record.nonce, keyVersion: record.keyVersion.version,
    updatedAt: record.updatedAt, formatVersion: record.formatVersion, algorithm: "AES-256-GCM" } : null;
}

export async function contactBackfillPage(actor: Actor, deviceId: string, type: ContactBackfillType, after: string, sourceId?: string) {
  return prisma.$transaction(async tx => {
    const key = await authorize(tx, actor, deviceId);
    const { table, present } = identifiers(type);
    const ids = sourceId ? [{ id: sourceId }] : await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM ${table} WHERE "schoolId"=${actor.schoolId} AND id>${after} AND (${present}) ORDER BY id LIMIT 26`);
    const page = ids.slice(0, 25);
    const records = [];
    for (const { id } of page) {
      const original = await source(tx, actor.schoolId, type, id);
      const encrypted = await copy(tx, actor.schoolId, type, id);
      records.push({ sourceId: id, sourceUpdatedAt: original.updatedAt.toISOString(), payload: original.payload,
        recordId: encrypted?.id ?? randomUUID(), copy: encrypted ? { ...encrypted, updatedAt: encrypted.updatedAt.toISOString() } : null });
    }
    return { schoolId: actor.schoolId, type, keyVersion: key.keyVersion, records, nextCursor: ids.length > 25 ? page.at(-1)!.id : null };
  }, { isolationLevel: "Serializable", timeout: 15000 });
}

export async function writeContactBackfill(actor: Actor, deviceId: string, input: ContactBackfillInput) {
  return prisma.$transaction(async tx => {
    const key = await authorize(tx, actor, deviceId);
    if (input.keyVersion !== key.keyVersion) throw new ApiError(409, "Vault key changed. Original retained.");
    const original = await source(tx, actor.schoolId, input.type, input.sourceId);
    if (original.updatedAt.toISOString() !== input.sourceUpdatedAt) throw new ApiError(409, "Source changed. Restart reconciliation; original retained.");
    const existing = await copy(tx, actor.schoolId, input.type, input.sourceId);
    if (input.action === "copy") {
      if (existing) {
        // Retry after a lost response is safe only for the exact same write.
        if (existing.id === input.id && existing.keyVersion === input.keyVersion && existing.ciphertext === input.ciphertext && existing.nonce === input.nonce) return { id: existing.id };
        throw new ApiError(409, "Encrypted copy exists. It was preserved; review it instead of overwriting.");
      }
      if (input.type === "Student") {
        await tx.encryptedStudentData.create({ data: { id: input.id, schoolId: actor.schoolId, studentId: input.sourceId, category: "CONTACT", keyVersion: input.keyVersion,
          ciphertext: input.ciphertext, nonce: input.nonce, algorithm: "AES-256-GCM", formatVersion: 1 } });
      } else {
        await tx.encryptedModuleContact.create({ data: { id: input.id, schoolId: actor.schoolId, keyVersionId: key.keyVersionId,
          [MODULE_CONTACT_SOURCE_COLUMNS[input.type as ModuleContactType]]: input.sourceId,
          ciphertext: input.ciphertext, nonce: input.nonce, formatVersion: 1, sourceUpdatedAt: original.updatedAt } });
      }
    } else {
      if (!existing || existing.id !== input.id || existing.updatedAt.toISOString() !== input.recordUpdatedAt || existing.keyVersion !== key.keyVersion || existing.formatVersion !== 1 || existing.algorithm !== "AES-256-GCM") throw new ApiError(409, "Encrypted copy changed. Read and compare again.");
      if (input.type === "Student") {
        const receipt = { sourceUpdatedAt: original.updatedAt, recordUpdatedAt: existing.updatedAt, keyVersion: key.keyVersion, outcome: input.outcome, reviewedAt: new Date() };
        await tx.studentContactMigrationReview.upsert({ where: { schoolId_recordId: { schoolId: actor.schoolId, recordId: existing.id } },
          create: { schoolId: actor.schoolId, recordId: existing.id, ...receipt }, update: receipt });
      } else {
        // Review metadata may advance to a new source revision only after exact
        // browser comparison. Ciphertext is never replaced, even on mismatch.
        await tx.encryptedModuleContact.update({ where: { id: existing.id, schoolId: actor.schoolId },
          data: { verifiedAt: input.outcome === "MATCH" ? new Date() : null, ...(input.outcome === "MATCH" ? { sourceUpdatedAt: original.updatedAt } : {}) } });
      }
    }
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: input.action === "copy" ? "IMPORT" : "UPDATE", entityType: "CONTACT_BACKFILL", entityId: input.id,
      summary: "Contact backfill copy/review; originals and prior Vault values retained.",
      metadata: { type: input.type, sourceId: input.sourceId, sourceUpdatedAt: input.sourceUpdatedAt, keyVersion: input.keyVersion, deviceId, action: input.action, ...(input.action === "review" ? { outcome: input.outcome } : {}) } });
    return { id: input.id };
  }, { isolationLevel: "Serializable" });
}
