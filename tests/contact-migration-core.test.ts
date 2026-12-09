import assert from "node:assert/strict";
import test from "node:test";
import { CONTACT_MIGRATION_FIELDS, contactMigrationPayload, contactMigrationMatches, contactMigrationPreviewEnabled, type ContactMigrationSource } from "../src/features/privacy/contact-migration-core.ts";
import { generateContactVaultKey, encryptContactPayload, decryptContactPayload } from "../src/features/privacy/vault-crypto.ts";

test("migration covers every supported field and preserves exact values", () => {
  const source = Object.fromEntries(CONTACT_MIGRATION_FIELDS.map(field=>[field, null])) as ContactMigrationSource;
  source.phone = "  +91 00000 00000 ";
  source.address = "";
  source.guardianPhone = "000";
  const payload = contactMigrationPayload(source);
  assert.deepEqual(payload, {phone:source.phone,address:"",guardianPhone:"000"});
  assert.equal(CONTACT_MIGRATION_FIELDS.length,15);
  assert.equal(contactMigrationMatches(payload,{...payload}),true);
  assert.equal(contactMigrationMatches(payload,{...payload,phone:"changed"}),false);
  assert.equal(contactMigrationMatches(payload,{...payload,email:"extra"}),false);
  assert.equal(contactMigrationMatches(payload,{phone:source.phone,address:""}),false);
  assert.equal(contactMigrationMatches(payload,null),false);
});

test("copy round trip retains original contact values and is school-bound", async () => {
  const key = await generateContactVaultKey();
  const payload = {phone:"0000000000",address:"Synthetic fixture"};
  const scope = {key,schoolId:"test-school",recordId:"fixture-record",keyVersion:1};
  const encrypted = await encryptContactPayload({...scope,payload});
  assert.equal(contactMigrationMatches(payload,await decryptContactPayload({...scope,...encrypted})),true);
  await assert.rejects(decryptContactPayload({...scope,...encrypted,schoolId:"other-school"}));
});

test("copy preview fails closed unless both staging flags are explicitly enabled", () => {
  assert.equal(contactMigrationPreviewEnabled({}),false);
  assert.equal(contactMigrationPreviewEnabled({SCHOOLDB_STAGING_ENABLED:"true"}),false);
  assert.equal(contactMigrationPreviewEnabled({SCHOOLDB_CONTACT_MIGRATION_PREVIEW_ENABLED:"true"}),false);
  assert.equal(contactMigrationPreviewEnabled({SCHOOLDB_STAGING_ENABLED:"true",SCHOOLDB_CONTACT_MIGRATION_PREVIEW_ENABLED:"true"}),true);
});
