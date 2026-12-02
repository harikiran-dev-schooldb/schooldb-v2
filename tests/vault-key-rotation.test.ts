import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { confirmVaultRotationBatchSchema, rotationHasExactDeviceCoverage, rotationReady, stageVaultKeyRotationSchema } from "../src/features/privacy/vault-key-rotation-core.ts";
import { decryptContactPayload, encryptContactPayload, generateContactVaultKey } from "../src/features/privacy/vault-crypto.ts";

test("rotation requires every record and two verified recovery copies", () => {
  const ready = { totalRecords: 2, readyRecords: 2, incompatibleRecords: 0, verifiedRecoveryCopies: 2 };
  assert.equal(rotationReady(ready), true);
  for (const changed of [{readyRecords:1},{incompatibleRecords:1},{verifiedRecoveryCopies:1}]) assert.equal(rotationReady({...ready,...changed}),false);
});

test("rotation envelope coverage rejects omitted, substituted and duplicate devices", () => {
  const expected = [{id:"a",publicKeyFingerprint:"fa"},{id:"b",publicKeyFingerprint:"fb"}];
  const a = {deviceId:"a",publicKeyFingerprint:"fa"};
  const b = {deviceId:"b",publicKeyFingerprint:"fb"};
  assert.equal(rotationHasExactDeviceCoverage(expected,[a,b]),true);
  assert.equal(rotationHasExactDeviceCoverage(expected,[a]),false);
  assert.equal(rotationHasExactDeviceCoverage(expected,[a,a]),false);
  assert.equal(rotationHasExactDeviceCoverage(expected,[a,{...b,publicKeyFingerprint:"wrong"}]),false);
});

test("rotation batch rejects duplicate records and oversized batches", () => {
  const record = {id:"123e4567-e89b-42d3-a456-426614174000",studentId:"student",ciphertext:"a".repeat(32),nonce:"a".repeat(16),algorithm:"AES-256-GCM",formatVersion:1,sourceKeyVersion:1,sourceUpdatedAt:"2026-12-02T00:00:00.000Z"};
  assert.equal(stageVaultKeyRotationSchema.safeParse({targetKeyVersion:2,records:[record]}).success,true);
  assert.equal(confirmVaultRotationBatchSchema.safeParse({action:"confirm",targetKeyVersion:2,records:[record]}).success,false);
  assert.equal(confirmVaultRotationBatchSchema.safeParse({action:"confirm",targetKeyVersion:2,records:[{...record,stagedUpdatedAt:record.sourceUpdatedAt}]}).success,true);
  assert.equal(stageVaultKeyRotationSchema.safeParse({targetKeyVersion:2,records:[record,record]}).success,false);
  assert.equal(stageVaultKeyRotationSchema.safeParse({targetKeyVersion:2,records:Array(26).fill(record)}).success,false);
});

test("new ciphertext remains bound to new version, record, school and key", async () => {
  const oldKey = await generateContactVaultKey(), newKey = await generateContactVaultKey();
  const scope = {schoolId:"school",recordId:"record"};
  const payload = {phone:"0000000000",address:"synthetic"};
  const old = await encryptContactPayload({...scope,key:oldKey,keyVersion:1,payload});
  const restored = await decryptContactPayload({...scope,key:oldKey,...old});
  const rotated = await encryptContactPayload({...scope,key:newKey,keyVersion:2,payload:restored});
  assert.deepEqual(await decryptContactPayload({...scope,key:newKey,...rotated}),payload);
  await assert.rejects(decryptContactPayload({...scope,key:oldKey,...rotated}));
  await assert.rejects(decryptContactPayload({...scope,key:newKey,...rotated,keyVersion:1}));
  await assert.rejects(decryptContactPayload({...scope,key:newKey,...rotated,recordId:"another"}));
});

test("activation clears both school-scoped staging tables only after live record count validation", () => {
  const source = readFileSync(new URL("../src/features/privacy/vault-key-rotation.service.ts", import.meta.url), "utf8");
  const activation = source.slice(source.indexOf("export async function activateVaultKeyRotation"));
  const validated = activation.indexOf("if (changedTotal !== counts.totalRecords)");
  const moduleCleanup = activation.indexOf("await tx.moduleContactRotation.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });");
  const studentCleanup = activation.indexOf("await tx.vaultKeyRotationRecord.deleteMany({ where: { schoolId: actor.schoolId, keyVersionId: pending.id } });");
  const keySwitch = activation.indexOf("await tx.schoolVault.update");
  assert.ok(validated >= 0 && moduleCleanup > validated && studentCleanup > validated && keySwitch > moduleCleanup && keySwitch > studentCleanup);
  assert.ok(activation.includes('isolationLevel: "Serializable"'));
});
