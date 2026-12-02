import assert from "node:assert/strict";
import test from "node:test";
import { moduleContactCopySchema, moduleContactFixtureAllowed, moduleContactMatches, moduleContactPayload } from "../src/features/privacy/module-contact-core.ts";
import { encryptModuleContact, decryptModuleContact } from "../src/features/privacy/module-contact-crypto.ts";
import { generateContactVaultKey } from "../src/features/privacy/vault-crypto.ts";

test("module preview requires staging, explicit flag, exact type and fixture ID", () => {
  const env = { SCHOOLDB_STAGING_ENABLED:"true", SCHOOLDB_MODULE_CONTACT_PREVIEW_ENABLED:"true", SCHOOLDB_MODULE_CONTACT_FIXTURES:"Teacher:dummy" };
  assert.equal(moduleContactFixtureAllowed(env,"Teacher","dummy"),true);
  assert.equal(moduleContactFixtureAllowed(env,"AdmissionEnquiry","dummy"),false);
  assert.equal(moduleContactFixtureAllowed(env,"Teacher","other"),false);
  assert.equal(moduleContactFixtureAllowed({...env,SCHOOLDB_STAGING_ENABLED:"false"},"Teacher","dummy"),false);
  assert.equal(moduleContactFixtureAllowed({...env,SCHOOLDB_MODULE_CONTACT_PREVIEW_ENABLED:"false"},"Teacher","dummy"),false);
});

test("module copy preserves exact values and rejects extra or missing fields", () => {
  const payload = moduleContactPayload("AdmissionEnquiry",{ mobile:" 0000000000 " });
  assert.deepEqual(payload,{mobile:" 0000000000 "});
  assert.deepEqual(moduleContactPayload("AdmissionEnquiry",{mobile:null}),{});
  assert.equal(moduleContactMatches(payload,{mobile:"0000000000"}),false);
  assert.equal(moduleContactMatches(payload,{...payload,email:"extra"}),false);
  assert.throws(()=>moduleContactPayload("AdmissionEnquiry",{}));
  assert.equal(moduleContactCopySchema.safeParse({type:"User"}).success,false);
});

test("module ciphertext cannot move between schools, modules, source IDs or key versions", async () => {
  const key = await generateContactVaultKey();
  const scope = {schoolId:"school-a",type:"Teacher" as const,sourceId:"staff",recordId:"copy",keyVersion:1};
  const payload = {phone:"",email:"synthetic@example.invalid"};
  const encrypted = await encryptModuleContact(key,scope,payload);
  assert.deepEqual(await decryptModuleContact(key,scope,encrypted),payload);
  await assert.rejects(decryptModuleContact(key,{...scope,schoolId:"school-b"},encrypted));
  await assert.rejects(decryptModuleContact(key,{...scope,type:"AdmissionEnquiry"},encrypted));
  await assert.rejects(decryptModuleContact(key,{...scope,sourceId:"other"},encrypted));
  await assert.rejects(decryptModuleContact(key,{...scope,recordId:"other"},encrypted));
  await assert.rejects(decryptModuleContact(key,{...scope,keyVersion:2},encrypted));
});

test("module key rotation preserves exact contact payload across versions", async () => {
  const oldKey = await generateContactVaultKey();
  const newKey = await generateContactVaultKey();
  const source = {schoolId:"school-a",type:"AdmissionApplication" as const,sourceId:"test-app",recordId:"test-copy",keyVersion:1};
  const original = {email:"synthetic@example.invalid",address:"  ",fatherPhone:"0000000000"};
  const prior = await encryptModuleContact(oldKey,source,original);
  const decoded = await decryptModuleContact(oldKey,source,prior) as Record<string,string>;
  const target = {...source,keyVersion:2};
  const next = await encryptModuleContact(newKey,target,decoded);
  assert.ok(moduleContactMatches(original,await decryptModuleContact(newKey,target,next)));
  await assert.rejects(decryptModuleContact(oldKey,target,next));
  await assert.rejects(decryptModuleContact(newKey,source,next));
});
