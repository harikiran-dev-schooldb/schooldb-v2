import assert from "node:assert/strict";
import test from "node:test";

import {
  approvalMatchesPendingDevice,
  approveVaultDeviceSchema,
  recoverVaultDeviceSchema,
  requestVaultDeviceSchema,
  rotateVaultRecoverySchema,
  regeneratePendingRecoverySchema,
  pendingRecoveryIdsMatch,
} from "../src/features/privacy/vault-device-enrollment-core.ts";

const publicKeyJwk = { kty: "RSA" as const, n: "n".repeat(512), e: "AQAB" as const };
const fingerprint = "f".repeat(43);

test("device enrollment accepts only the expected RSA-3072 wire shape", () => {
  assert.equal(requestVaultDeviceSchema.parse({ name: "Principal laptop", platform: "WEB", publicKeyJwk, publicKeyFingerprint: fingerprint }).publicKeyFingerprint, fingerprint);
  assert.throws(() => requestVaultDeviceSchema.parse({ name: "Principal laptop", platform: "WEB", publicKeyJwk: { ...publicKeyJwk, e: "Aw" }, publicKeyFingerprint: fingerprint }));
  assert.throws(() => requestVaultDeviceSchema.parse({ name: "Principal laptop", platform: "WEB", publicKeyJwk: { ...publicKeyJwk, n: "short" }, publicKeyFingerprint: fingerprint }));
  assert.throws(() => requestVaultDeviceSchema.parse({ name: "Principal laptop", platform: "WEB", publicKeyJwk: { ...publicKeyJwk, alg: "RS256" }, publicKeyFingerprint: fingerprint }));
});

test("device approval binds the envelope to the pending fingerprint and key version", () => {
  assert.equal(approveVaultDeviceSchema.parse({ wrappedKey: "w".repeat(512), publicKeyFingerprint: fingerprint, keyVersion: 1 }).keyVersion, 1);
  assert.equal(approvalMatchesPendingDevice({ storedFingerprint: fingerprint, calculatedFingerprint: fingerprint, submittedFingerprint: fingerprint }), true);
  assert.equal(approvalMatchesPendingDevice({ storedFingerprint: fingerprint, calculatedFingerprint: "x".repeat(43), submittedFingerprint: fingerprint }), false);
  assert.equal(approvalMatchesPendingDevice({ storedFingerprint: fingerprint, calculatedFingerprint: fingerprint, submittedFingerprint: "x".repeat(43) }), false);
  assert.throws(() => approveVaultDeviceSchema.parse({ wrappedKey: "short", publicKeyFingerprint: fingerprint, keyVersion: 1 }));
  assert.throws(() => approveVaultDeviceSchema.parse({ wrappedKey: "w".repeat(512), publicKeyFingerprint: fingerprint, keyVersion: 0 }));
});

test("lost-device recovery requires a proof and two distinct replacement recovery copies", () => {
  const recoveryEnvelope = (label: string, proofCommitment: string) => ({
    label,
    ciphertext: "c".repeat(64),
    nonce: "n".repeat(16),
    salt: "s".repeat(22),
    iterations: 310_000 as const,
    proofCommitment,
  });
  const input = {
    recoveryEnvelopeId: "recovery-1",
    keyVersion: 1,
    keyVerifier: "v".repeat(43),
    proof: "p".repeat(43),
    device: { name: "Recovered browser", platform: "WEB", publicKeyJwk, publicKeyFingerprint: fingerprint, wrappedKey: "w".repeat(512) },
    replacementProofs: ["a".repeat(43), "b".repeat(43)],
    replacementRecoveryEnvelopes: [recoveryEnvelope("Principal offline copy", "a".repeat(43)), recoveryEnvelope("School safe copy", "b".repeat(43))],
  };
  assert.equal(recoverVaultDeviceSchema.parse(input).replacementRecoveryEnvelopes.length, 2);
  assert.throws(() => recoverVaultDeviceSchema.parse({ ...input, proof: "short" }));
  assert.throws(() => recoverVaultDeviceSchema.parse({ ...input, replacementProofs: undefined }));
  assert.throws(() => recoverVaultDeviceSchema.parse({ ...input, replacementProofs: ["a".repeat(43)] }));
  assert.throws(() => rotateVaultRecoverySchema.parse({ keyVersion: 1, keyVerifier: input.keyVerifier, replacementRecoveryEnvelopes: input.replacementRecoveryEnvelopes }));
  assert.throws(() => recoverVaultDeviceSchema.parse({ ...input, replacementRecoveryEnvelopes: [recoveryEnvelope("Same copy", "a".repeat(43)), recoveryEnvelope("same copy", "b".repeat(43))] }));
  assert.throws(() => recoverVaultDeviceSchema.parse({ ...input, replacementRecoveryEnvelopes: [recoveryEnvelope("First copy", "a".repeat(43)), recoveryEnvelope("Second copy", "a".repeat(43))] }));
  assert.equal(rotateVaultRecoverySchema.parse({ keyVersion: 1, keyVerifier: input.keyVerifier, replacementProofs: input.replacementProofs, replacementRecoveryEnvelopes: input.replacementRecoveryEnvelopes }).keyVersion, 1);
  assert.throws(() => rotateVaultRecoverySchema.parse({ keyVersion: 1, keyVerifier: input.keyVerifier, replacementProofs: input.replacementProofs, replacementRecoveryEnvelopes: [input.replacementRecoveryEnvelopes[0]] }));
});

test("pending recovery regeneration requires both verified copies and exact distinct current IDs",()=>{
  const envelope=(label:string,proofCommitment:string)=>({label,ciphertext:"c".repeat(64),nonce:"n".repeat(16),salt:"s".repeat(22),iterations:310_000,proofCommitment});
  const input={keyVersion:1,keyVerifier:"v".repeat(43),expectedRecoveryIds:["old-1","old-2"],replacementRecoveryEnvelopes:[envelope("Principal offline copy","a".repeat(43)),envelope("School safe copy","b".repeat(43))],replacementProofs:["p".repeat(43),"q".repeat(43)]};
  assert.equal(regeneratePendingRecoverySchema.safeParse(input).success,true);
  for(const value of [{...input,expectedRecoveryIds:["old-1","old-1"]},{...input,expectedRecoveryIds:["old-1"]},{...input,replacementProofs:["p".repeat(43)]},{...input,keyVersion:0},{...input,rawKey:"not allowed"}]) assert.equal(regeneratePendingRecoverySchema.safeParse(value).success,false);
  assert.equal(pendingRecoveryIdsMatch(["old-1","old-2"],["old-2","old-1"]),true);
  assert.equal(pendingRecoveryIdsMatch(["old-1","old-2"],["old-1","new-2"]),false);
  assert.equal(pendingRecoveryIdsMatch(["old-1","old-1"],["old-1","old-1"]),false);
  assert.equal(pendingRecoveryIdsMatch(["old-1","old-2"],["old-1","old-2","new-3"]),false);
});
