import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { contactBackfillEnabled, contactBackfillInput, CONTACT_BACKFILL_TYPES, type BackfillRecord } from "../src/features/privacy/contact-backfill-core.ts";
import { runContactBackfill, type BackfillTransport } from "../src/features/privacy/contact-backfill-client.ts";
import { generateContactVaultKey } from "../src/features/privacy/vault-crypto.ts";

test("real-contact migration is opt-in for exact school IDs and rejects destructive or plaintext input", () => {
  const env = { SCHOOLDB_CONTACT_BACKFILL_ENABLED: "true", SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS: "one,two" };
  assert.ok(contactBackfillEnabled(env, "one"));
  assert.equal(contactBackfillEnabled(env, "on"), false);
  assert.equal(contactBackfillEnabled({ ...env, SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS: "*" }, "one"), false);
  assert.equal(contactBackfillEnabled({ ...env, SCHOOLDB_CONTACT_BACKFILL_ENABLED: "false" }, "one"), false);
  const copy = { action: "copy", type: "Student", sourceId: "test", sourceUpdatedAt: new Date().toISOString(), id: randomUUID(), keyVersion: 1, nonce: "a".repeat(16), ciphertext: "a".repeat(24) };
  assert.ok(contactBackfillInput.safeParse(copy).success);
  for (const extra of [{ deletePlaintext: true }, { phone: "private" }, { overwrite: true }]) assert.equal(contactBackfillInput.safeParse({ ...copy, ...extra }).success, false);
  assert.equal(contactBackfillInput.safeParse({ ...copy, type: "User" }).success, false);
  assert.equal(CONTACT_BACKFILL_TYPES.length, 10);
});

test("coordinator independently reads stored data, resumes without overwriting and preserves differing copies", async () => {
  const key = await generateContactVaultKey();
  const row: BackfillRecord = { sourceId: "fixture", sourceUpdatedAt: new Date().toISOString(), recordId: randomUUID(), payload: { phone: "  00000  ", address: "", city: "విజయవాడ" }, copy: null };
  let reads = 0, copies = 0, matches = 0;
  const transport: BackfillTransport = {
    page: async type => { reads++; return { schoolId: "school", keyVersion: 1, type, records: type === "Student" ? [row] : [], nextCursor: null }; },
    write: async input => {
      if (input.action === "copy") { copies++; row.copy = { ...input, updatedAt: new Date().toISOString(), formatVersion: 1, algorithm: "AES-256-GCM" }; }
      else if (input.outcome === "MATCH") matches++;
    },
  };
  const options = { key, schoolId: "school", keyVersion: 1, transport, signal: new AbortController().signal, onProgress: () => {} };
  assert.equal((await runContactBackfill(options)).conflicts, 0);
  assert.equal(reads, 11); assert.equal(copies, 1); assert.equal(matches, 1);
  assert.equal((await runContactBackfill(options)).copied, 0);
  const prior = row.copy;
  row.payload.phone = "different ordinary value";
  assert.equal((await runContactBackfill(options)).conflicts, 1);
  assert.equal(row.copy, prior); assert.equal(copies, 1);
});

test("cancel, cross-school responses and changed independent readback cannot produce a MATCH receipt", async () => {
  const key = await generateContactVaultKey();
  let reviews = 0;
  const row: BackfillRecord = { sourceId: "fixture", sourceUpdatedAt: new Date().toISOString(), recordId: randomUUID(), payload: { phone: "test" }, copy: null };
  const options = { key, schoolId: "school", keyVersion: 1, signal: new AbortController().signal, onProgress: () => {} };
  const transport: BackfillTransport = {
    page: async type => ({ schoolId: "other", keyVersion: 1, type, records: [row], nextCursor: null }),
    write: async () => { reviews++; },
  };
  await assert.rejects(runContactBackfill({ ...options, transport }), /School or Vault/);
  assert.equal(reviews, 0);
  const abort = new AbortController(); abort.abort();
  await assert.rejects(runContactBackfill({ ...options, transport, signal: abort.signal }), { name: "AbortError" });
  transport.page = async type => ({ schoolId: "school", keyVersion: 1, type, records: [row], nextCursor: null });
  transport.write = async input => {
    if (input.action === "review") reviews++;
    else { row.copy = { ...input, updatedAt: new Date().toISOString(), formatVersion: 1, algorithm: "AES-256-GCM" }; row.sourceUpdatedAt = new Date(0).toISOString(); }
  };
  // Return detached snapshots, as HTTP does, so post-write mutation is observable.
  const page = transport.page;
  transport.page = async (...args) => structuredClone(await page(...args));
  await assert.rejects(runContactBackfill({ ...options, transport }), /identity changed/);
  assert.equal(reviews, 0);
});
