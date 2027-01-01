import { createHmac } from "node:crypto";
import { Prisma, type PrismaClient } from "../../generated/prisma/client.ts";
import { SERVER_CONTACT_FIELDS, SERVER_CONTACT_JSON_FIELDS, SERVER_CONTACT_PREFIX } from "./server-contact-contract.ts";
import { contactKeyring, contactLookupToken, decryptServerContact, encryptServerContact, ContactEncryptionError } from "./server-contact-crypto.ts";

type Db = PrismaClient;
export const SERVER_CONTACT_MODELS = [...new Set([...Object.keys(SERVER_CONTACT_FIELDS), ...Object.keys(SERVER_CONTACT_JSON_FIELDS)])];
const pk = (model: string) => model === "SchoolAdministrationProfile" ? "schoolId" : "id";
const columns = (model: string) => [...(SERVER_CONTACT_FIELDS[model] ?? []), ...(SERVER_CONTACT_JSON_FIELDS[model] ?? [])];
const identifier = (value: string) => Prisma.raw(`"${value}"`);
function validateModel(model: string) { if (!SERVER_CONTACT_MODELS.includes(model)) throw new Error("Unknown contact storage model."); }
export function contactLookupCommitment() {
  return createHmac("sha256", contactKeyring().lookup).update("schooldb:server-contact:lookup-custody:v1").digest("hex");
}
function isJson(model: string, field: string) { return (SERVER_CONTACT_JSON_FIELDS[model] ?? []).includes(field); }
function decode(model: string, field: string, value: unknown): string | null {
  if (value === null) return null;
  if (isJson(model, field)) {
    if (!value || typeof value !== "object" || Array.isArray(value) || !("_sdbc" in value) || typeof value._sdbc !== "string") throw new ContactEncryptionError();
    return decryptServerContact(model, field, value._sdbc);
  }
  if (typeof value !== "string" || !value.startsWith(SERVER_CONTACT_PREFIX)) throw new ContactEncryptionError();
  return decryptServerContact(model, field, value);
}
function valueSql(model: string, field: string, value: unknown) {
  return isJson(model, field) ? Prisma.sql`${JSON.stringify(value)}::jsonb` : Prisma.sql`${value}`;
}
async function state(tx: Prisma.TransactionClient, migrating = true) {
  const stored = await tx.serverContactEncryptionState.findUnique({ where: { id: "contacts" } });
  const ring = contactKeyring();
  if (!stored || (migrating && stored.phase !== "MIGRATING") || stored.lookupKeyCommitment !== contactLookupCommitment() || stored.activeKeyId !== ring.active) throw new Error("Contact migration state/key custody changed. Do not discard old keys.");
  return stored;
}
export async function prepareServerContactMigration(db: Db) {
  const ring = contactKeyring(), commitment = contactLookupCommitment();
  return db.$transaction(async tx => {
    const existing = await tx.serverContactEncryptionState.findUnique({ where: { id: "contacts" } });
    if (existing && existing.lookupKeyCommitment !== commitment) throw new Error("Lookup-key replacement requires a separately reviewed identity-index migration.");
    await tx.serverContactEncryptionState.upsert({ where: { id: "contacts" },
      create: { id: "contacts", phase: "MIGRATING", activeKeyId: ring.active, lookupKeyCommitment: commitment },
      update: { phase: "MIGRATING", activeKeyId: ring.active, verifiedAt: null, verificationReport: Prisma.DbNull } });
    // Detect normalization collisions before changing any contact. The database
    // fence is already active in this transaction and serializable conflicts fail.
    for (const [model, field, scope] of [["User", "email", null], ["WhatsappRecipient", "phone", "campaignId"], ["CommunicationSenderIdentity", "email", "schoolId"], ["EmailIntegration", "mailboxEmail", "schoolId"]] as const) {
      const rows = await tx.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`SELECT id, ${identifier(field)} ${scope ? Prisma.sql`, ${identifier(scope)}` : Prisma.empty} FROM ${identifier(model)}`);
      const seen = new Set<string>();
      for (const row of rows) {
        if (scope && row[scope] === null) continue; // Preserve PostgreSQL NULL uniqueness semantics.
        const raw = row[field]; if (typeof raw !== "string") throw new Error("Unexpected identity contact format.");
        const plain = raw.startsWith(SERVER_CONTACT_PREFIX) ? decryptServerContact(model, field, raw) : raw;
        const token = JSON.stringify([scope ? row[scope] : "global", contactLookupToken(model, field, plain)]);
        if (seen.has(token)) throw new Error("Normalized contact identity collision found. Resolve it before migration; no values were changed.");
        seen.add(token);
      }
    }
    return { phase: "MIGRATING", activeKeyId: ring.active, contactWritesPaused: true };
  }, { isolationLevel: "Serializable", timeout: 60000 });
}

export async function migrateServerContactBatch(db: Db, model: string, after = "", limit = 25) {
  validateModel(model);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || after.length > 200) throw new Error("Invalid contact migration batch.");
  return db.$transaction(async tx => {
    await state(tx);
    await tx.$queryRaw`SELECT set_config('schooldb.contact_migration','on',true)`;
    const selected = [pk(model), ...columns(model)];
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`SELECT ${Prisma.join(selected.map(identifier))} FROM ${identifier(model)} WHERE ${identifier(pk(model))}>${after} ORDER BY ${identifier(pk(model))} LIMIT ${limit + 1}`);
    const page = rows.slice(0, limit); let changedFields = 0;
    for (const row of page) {
      const updates: Prisma.Sql[] = [], comparisons: Prisma.Sql[] = [], expected = new Map<string, string | null>();
      for (const field of columns(model)) {
        const raw = row[field];
        comparisons.push(Prisma.sql`${identifier(field)} IS NOT DISTINCT FROM ${valueSql(model, field, raw)}`);
        if (raw === null) { expected.set(field, null); continue; }
        const json = isJson(model, field);
        const existingCipher = json ? raw && typeof raw === "object" && "_sdbc" in raw ? raw._sdbc : null : raw;
        const encrypted = typeof existingCipher === "string" && existingCipher.startsWith(SERVER_CONTACT_PREFIX);
        const plain = encrypted ? decode(model, field, raw)! : json ? JSON.stringify(raw) : typeof raw === "string" ? raw : (() => { throw new Error("Unexpected contact format; source retained."); })();
        expected.set(field, plain);
        if (encrypted && String(existingCipher).split(":")[1] === contactKeyring().active) continue;
        const ciphertext = encryptServerContact(model, field, plain);
        if (decryptServerContact(model, field, ciphertext) !== plain) throw new Error("Local contact encryption comparison failed.");
        updates.push(Prisma.sql`${identifier(field)}=${valueSql(model, field, json ? { _sdbc: ciphertext } : ciphertext)}`);
      }
      if (updates.length) {
        const changed = await tx.$executeRaw(Prisma.sql`UPDATE ${identifier(model)} SET ${Prisma.join(updates)} WHERE ${identifier(pk(model))}=${row[pk(model)]} AND ${Prisma.join(comparisons, " AND ")}`);
        if (changed !== 1) throw new Error("Concurrent contact edit detected. Resume; source was not overwritten.");
        changedFields += updates.length;
      }
      const [saved] = await tx.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`SELECT ${Prisma.join(selected.map(identifier))} FROM ${identifier(model)} WHERE ${identifier(pk(model))}=${row[pk(model)]}`);
      if (!saved) throw new Error("Stored contact disappeared during verification.");
      for (const [field, original] of expected) if (decode(model, field, saved[field]) !== original) throw new Error("Stored contact comparison failed. Batch rolled back.");
    }
    // Source timestamps and IDs are intentionally unchanged. No contact-bearing
    // field is cleared. A whole batch rolls back on any failed readback.
    return { model, records: page.length, changedFields, nextCursor: rows.length > limit ? String(page.at(-1)![pk(model)]) : null };
  }, { isolationLevel: "Serializable", timeout: 30000 });
}

async function verify(tx: Prisma.TransactionClient, requireMigrating = true) {
  const current = await state(tx, requireMigrating);
  if (!["MIGRATING", "ENFORCED"].includes(current.phase)) throw new Error("Contact storage is not ready for verification.");
  const ring = contactKeyring();
  const digest = createHmac("sha256", ring.lookup).update("schooldb:server-contact-manifest:v1");
  const models: Array<{ model: string; records: number; encryptedFields: number }> = [];
  for (const model of SERVER_CONTACT_MODELS) {
    let after = "", records = 0, encryptedFields = 0;
    for (;;) {
      const rows = await tx.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`SELECT ${Prisma.join([pk(model), ...columns(model)].map(identifier))} FROM ${identifier(model)} WHERE ${identifier(pk(model))}>${after} ORDER BY ${identifier(pk(model))} LIMIT 100`);
      if (!rows.length) break;
      for (const row of rows) {
        records++;
        for (const field of columns(model)) {
          const raw = row[field]; decode(model, field, raw);
          if (raw !== null) {
            const ciphertext = isJson(model, field) ? (raw as { _sdbc: string })._sdbc : String(raw);
            if (ciphertext.split(":")[1] !== ring.active) throw new Error("Contact key rotation is incomplete.");
            encryptedFields++;
          }
          digest.update(JSON.stringify([model, row[pk(model)], field, raw]));
        }
      }
      after = String(rows.at(-1)![pk(model)]);
    }
    models.push({ model, records, encryptedFields });
  }
  return { activeKeyId: ring.active, manifest: digest.digest("hex"), models };
}
export async function verifyServerContactMigration(db: Db) {
  return db.$transaction(tx => verify(tx), { isolationLevel: "RepeatableRead", timeout: 120000 });
}
// Recovery inspection never changes phase or relaxes the restored write guard.
// The expected manifest must come from the matching backup's release record.
export async function verifyServerContactRecovery(db: Db, expectedManifest: string) {
  if (!/^[a-f0-9]{64}$/.test(expectedManifest)) throw new Error("A matching backup verification manifest is required.");
  return db.$transaction(async tx => {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    const report = await verify(tx, false);
    if (report.manifest !== expectedManifest) throw new Error("Recovered contacts do not match the backup manifest.");
    return { ...report, recoveryVerified: true };
  }, { isolationLevel: "RepeatableRead", timeout: 120000 });
}
export async function enforceServerContactStorage(db: Db, expectedManifest: string, evidence: { clientVerificationReference: string; keyRecoveryReference: string; restoreDrillReference: string; securityReviewReference: string }) {
  if (!/^[a-f0-9]{64}$/.test(expectedManifest) || !evidence || ["clientVerificationReference", "keyRecoveryReference", "restoreDrillReference", "securityReviewReference"].some(key => typeof evidence[key as keyof typeof evidence] !== "string" || evidence[key as keyof typeof evidence].trim().length < 10)) throw new Error("Verified manifest and externally reviewed client/key/restore/security evidence references required.");
  return db.$transaction(async tx => {
    const report = await verify(tx);
    if (report.manifest !== expectedManifest) throw new Error("Contact manifest changed. Verify again before enforcing.");
    await tx.serverContactEncryptionState.update({ where: { id: "contacts" }, data: { phase: "ENFORCED", verifiedAt: new Date(), verificationReport: { ...report, evidence } } });
    return { ...report, phase: "ENFORCED" };
  }, { isolationLevel: "Serializable", timeout: 120000 });
}
