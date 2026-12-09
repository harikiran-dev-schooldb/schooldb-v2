import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { MODULE_CONTACT_TYPES, MODULE_CONTACT_SOURCE_COLUMNS, moduleContactFields, moduleContactCopySchema, moduleContactRefreshSchema, moduleContactFixtureAllowed, moduleContactMatches, moduleContactPayload } from "../src/features/privacy/module-contact-core.ts";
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

test("every school-scoped module except students uses tenant-bound encrypted storage", () => {
  assert.equal(MODULE_CONTACT_TYPES.length,9);
  const schema=readFileSync(new URL("../prisma/schema.prisma",import.meta.url),"utf8");
  const migrations=["20261202150000_module_contact_storage","20261202170000_remaining_module_contacts"].map(name=>readFileSync(new URL("../prisma/migrations/"+name+"/migration.sql",import.meta.url),"utf8")).join("\n");
  for(const type of MODULE_CONTACT_TYPES){
    const column=MODULE_CONTACT_SOURCE_COLUMNS[type];
    assert.ok(moduleContactFields(type).length>0);
    assert.ok(schema.includes("@@unique([schoolId, "+column+"])"));
    assert.ok(migrations.includes('REFERENCES "'+type+'"("schoolId",'));
    assert.ok(migrations.includes('"'+column+'"'));
  }
});

test("remaining contact modules preserve exact values and reject cross-module ciphertext", async()=>{
  const key=await generateContactVaultKey();
  for(const type of MODULE_CONTACT_TYPES){
    const source=Object.fromEntries(moduleContactFields(type).map((field,index)=>[field,index===0?"  synthetic  ":null]));
    const payload=moduleContactPayload(type,source);
    const scope={schoolId:"synthetic-school",type,sourceId:"fixture",recordId:"encrypted-fixture",keyVersion:1};
    const encrypted=await encryptModuleContact(key,scope,payload);
    assert.ok(moduleContactMatches(payload,await decryptModuleContact(key,scope,encrypted)));
    const other=MODULE_CONTACT_TYPES.find(value=>value!==type)!;
    await assert.rejects(decryptModuleContact(key,{...scope,type:other},encrypted));
  }
});

test("stale synthetic refresh requires both source and stored copy revisions",()=>{
  const input={action:"refresh",type:"Teacher",sourceId:"fixture",id:"12b7fe0e-e091-4eb9-9be8-7a6a8cd2da35",sourceUpdatedAt:"2026-12-02T00:00:00.000Z",expectedRecordUpdatedAt:"2026-12-01T00:00:00.000Z",keyVersion:1,ciphertext:"A".repeat(32),nonce:"B".repeat(16),formatVersion:1};
  assert.equal(moduleContactRefreshSchema.safeParse(input).success,true);
  assert.equal(moduleContactRefreshSchema.safeParse({...input,expectedRecordUpdatedAt:undefined}).success,false);
  assert.equal(moduleContactRefreshSchema.safeParse({...input,sourceUpdatedAt:undefined}).success,false);
  assert.equal(moduleContactRefreshSchema.safeParse({...input,type:"User"}).success,false);
  assert.equal(moduleContactRefreshSchema.safeParse({...input,deletePlaintext:true}).success,false);
});
