import { CONTACT_BACKFILL_TYPES, type BackfillPage, type BackfillRecord, type ContactBackfillInput, type ContactBackfillType } from "./contact-backfill-core.ts";
import { encryptContactPayload, decryptContactPayload } from "./vault-crypto.ts";
import { encryptModuleContact, decryptModuleContact } from "./module-contact-crypto.ts";
import { moduleContactMatches } from "./module-contact-core.ts";

type Progress = { checked: number; copied: number; conflicts: number; type: ContactBackfillType };
export type BackfillTransport = {
  page(type: ContactBackfillType, after: string, sourceId?: string): Promise<BackfillPage>;
  write(input: ContactBackfillInput): Promise<unknown>;
};

// Browser and integration tests share this exact coordinator. It stores neither
// plaintext nor keys/cursors in persistent client storage. Resume scans afresh;
// durable review receipts and immutable existing copies make it idempotent.
export async function runContactBackfill(input: {
  key: CryptoKey; schoolId: string; keyVersion: number; transport: BackfillTransport;
  signal: AbortSignal; onProgress: (value: Progress) => void;
}) {
  const { key, schoolId, keyVersion, transport, signal } = input;
  const progress: Progress = { checked: 0, copied: 0, conflicts: 0, type: "Student" };
  const check = () => { signal.throwIfAborted(); };
  function validate(page: BackfillPage, type: ContactBackfillType) {
    check();
    if (page.schoolId !== schoolId || page.keyVersion !== keyVersion || page.type !== type) throw new Error("School or Vault key changed. Migration paused.");
  }
  async function decrypt(type: ContactBackfillType, row: BackfillRecord, encrypted: NonNullable<BackfillRecord["copy"]>) {
    if (encrypted.keyVersion !== keyVersion || encrypted.formatVersion !== 1 || encrypted.algorithm !== "AES-256-GCM") throw new Error("Incompatible encrypted copy.");
    const scope = { schoolId, recordId: encrypted.id, keyVersion };
    return type === "Student" ? decryptContactPayload({ ...scope, key, ...encrypted })
      : decryptModuleContact(key, { ...scope, type, sourceId: row.sourceId }, encrypted);
  }
  for (const type of CONTACT_BACKFILL_TYPES) {
    progress.type = type;
    let after = "";
    do {
      check();
      const page = await transport.page(type, after);
      validate(page, type);
      for (let row of page.records) {
        check();
        if (!row.copy) {
          const scope = { schoolId, recordId: row.recordId, keyVersion };
          const encrypted = type === "Student" ? await encryptContactPayload({ ...scope, key, payload: row.payload })
            : await encryptModuleContact(key, { ...scope, type, sourceId: row.sourceId }, row.payload);
          check();
          const restored = await decrypt(type, row, { ...encrypted, id: row.recordId, keyVersion, updatedAt: "", algorithm: "AES-256-GCM" });
          if (!moduleContactMatches(row.payload, restored)) throw new Error("Local verification failed. Originals retained.");
          check();
          await transport.write({ action: "copy", type, sourceId: row.sourceId, sourceUpdatedAt: row.sourceUpdatedAt,
            id: row.recordId, keyVersion, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce });
          check();
          // Independent GET, not the response to the write, verifies persistence.
          const persisted = await transport.page(type, "", row.sourceId);
          validate(persisted, type);
          const readback = persisted.records[0];
          if (persisted.records.length !== 1 || readback.sourceId !== row.sourceId || readback.recordId !== row.recordId || readback.sourceUpdatedAt !== row.sourceUpdatedAt || !readback.copy) throw new Error("Stored/source identity changed. Originals retained; resume reconciliation.");
          row = readback;
          progress.copied++;
        }
        check();
        const encrypted = row.copy!;
        let outcome: "MATCH" | "MISMATCH" | "UNREADABLE" = "UNREADABLE";
        try { outcome = moduleContactMatches(row.payload, await decrypt(type, row, encrypted)) ? "MATCH" : "MISMATCH"; }
        catch { /* Keep both original and existing ciphertext on any failure. */ }
        check();
        // A different key/format is preserved and reported, never replaced.
        if (encrypted.keyVersion === keyVersion && encrypted.formatVersion === 1 && encrypted.algorithm === "AES-256-GCM") {
          await transport.write({ action: "review", type, sourceId: row.sourceId, sourceUpdatedAt: row.sourceUpdatedAt,
            id: encrypted.id, keyVersion, recordUpdatedAt: encrypted.updatedAt, outcome });
        }
        check();
        progress.checked++;
        if (outcome !== "MATCH") progress.conflicts++;
        input.onProgress({ ...progress });
      }
      if (page.nextCursor !== null && page.nextCursor <= after) throw new Error("Migration cursor did not advance. Originals retained.");
      after = page.nextCursor ?? "";
    } while (after);
  }
  return progress;
}
