import assert from "node:assert/strict";
import test from "node:test";
import { webcrypto } from "node:crypto";

Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });

import {
  base64UrlToBytes,
  bytesToBase64Url,
  createRecoveryEnvelope,
  decryptContactPayload,
  encryptContactPayload,
  generateContactVaultKey,
  generateDeviceKeyPair,
  publicKeyFingerprint,
  recoverVaultKey,
  recoveryEnvelopeProof,
  recoveryProofCommitment,
  rewrapVaultKeyForDevice,
  unwrapVaultKeyForDevice,
  vaultKeyVerifier,
  wrapVaultKeyForDevice,
} from "../src/features/privacy/vault-crypto.ts";

test("web and device key wrapping preserves a Contact Vault key", async () => {
  const [device, key] = await Promise.all([generateDeviceKeyPair(), generateContactVaultKey()]);
  const publicJwk = await crypto.subtle.exportKey("jwk", device.publicKey);
  assert.equal((await publicKeyFingerprint(publicJwk)).length, 43);
  const unwrapped = await unwrapVaultKeyForDevice(await wrapVaultKeyForDevice(key, device.publicKey), device.privateKey);
  const encrypted = await encryptContactPayload({
    key: unwrapped,
    schoolId: "school-a",
    recordId: "wrapped-key-record",
    keyVersion: 1,
    payload: { phone: "9876543210" },
  });
  assert.deepEqual(
    await decryptContactPayload({
      key,
      schoolId: "school-a",
      recordId: encrypted.id,
      keyVersion: 1,
      ciphertext: encrypted.ciphertext,
      nonce: encrypted.nonce,
    }),
    { phone: "9876543210" },
  );
});

test("an authorized device can hand the vault key to a second device without making the AES key exportable", async () => {
  const [firstDevice, secondDevice, key] = await Promise.all([generateDeviceKeyPair(), generateDeviceKeyPair(), generateContactVaultKey()]);
  const firstEnvelope = await wrapVaultKeyForDevice(key, firstDevice.publicKey);
  const secondEnvelope = await rewrapVaultKeyForDevice(firstEnvelope, firstDevice.privateKey, secondDevice.publicKey);
  const secondKey = await unwrapVaultKeyForDevice(secondEnvelope, secondDevice.privateKey);
  assert.equal(secondKey.extractable, false);
  const encrypted = await encryptContactPayload({ key: secondKey, schoolId: "school-a", recordId: "handoff-record", keyVersion: 1, payload: { phone: "9876543210" } });
  assert.deepEqual(await decryptContactPayload({ key, schoolId: "school-a", recordId: encrypted.id, keyVersion: 1, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce }), { phone: "9876543210" });
  await assert.rejects(() => unwrapVaultKeyForDevice(secondEnvelope, firstDevice.privateKey));
});

test("an authorized device can explicitly unlock an exportable key only for recovery-copy rotation", async () => {
  const [device, key] = await Promise.all([generateDeviceKeyPair(), generateContactVaultKey()]);
  const wrapped = await wrapVaultKeyForDevice(key, device.publicKey);
  const ordinaryUnlock = await unwrapVaultKeyForDevice(wrapped, device.privateKey);
  const recoveryUnlock = await unwrapVaultKeyForDevice(wrapped, device.privateKey, true);
  assert.equal(ordinaryUnlock.extractable, false);
  assert.equal(recoveryUnlock.extractable, true);
  assert.equal(await vaultKeyVerifier(recoveryUnlock), await vaultKeyVerifier(key));
});

test("AES-256-GCM rejects tampering and incorrect school context", async () => {
  const key = await generateContactVaultKey();
  const encrypted = await encryptContactPayload({ key, schoolId: "school-a", recordId: "record-1", keyVersion: 1, payload: { fatherPhone: "9876543210" } });
  assert.deepEqual(await decryptContactPayload({ key, schoolId: "school-a", recordId: encrypted.id, keyVersion: 1, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce }), { fatherPhone: "9876543210" });
  await assert.rejects(() => decryptContactPayload({ key, schoolId: "school-b", recordId: encrypted.id, keyVersion: 1, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce }));
  const tampered = base64UrlToBytes(encrypted.ciphertext); tampered[0] ^= 1;
  await assert.rejects(() => decryptContactPayload({ key, schoolId: "school-a", recordId: encrypted.id, keyVersion: 1, ciphertext: bytesToBase64Url(tampered), nonce: encrypted.nonce }));
});

test("encryption uses unique 96-bit nonces", async () => {
  const key = await generateContactVaultKey();
  const values = await Promise.all(Array.from({ length: 64 }, (_, index) => encryptContactPayload({ key, schoolId: "school-a", recordId: `record-${index}`, keyVersion: 1, payload: { phone: String(index) } })));
  assert.equal(new Set(values.map((value) => value.nonce)).size, values.length);
  assert.ok(values.every((value) => base64UrlToBytes(value.nonce).length === 12));
});

test("school-controlled recovery code unwraps the same key and rejects a wrong code", async () => {
  const key = await generateContactVaultKey();
  const recovery = await createRecoveryEnvelope(key, "School safe copy");
  const recovered = await recoverVaultKey(recovery.code, recovery.envelope);
  assert.equal(await vaultKeyVerifier(recovered), await vaultKeyVerifier(key));
  await assert.rejects(() => recoverVaultKey("wrong-recovery-code", recovery.envelope));
});

test("encrypted contact data cannot be transplanted to another record or key version", async () => {
  const key = await generateContactVaultKey();
  const encrypted = await encryptContactPayload({ key, schoolId: "school-a", recordId: "record-a", keyVersion: 1, payload: { email: "example@example.com" } });
  const original = { key, schoolId: "school-a", recordId: encrypted.id, keyVersion: 1, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce };
  await assert.rejects(() => decryptContactPayload({ ...original, recordId: "record-b" }));
  await assert.rejects(() => decryptContactPayload({ ...original, keyVersion: 2 }));
});

test("new recovery copies use distinct commitments and reject swapped or incorrect proofs", async () => {
  const key = await generateContactVaultKey();
  const first = await createRecoveryEnvelope(key, "Principal offline copy");
  const second = await createRecoveryEnvelope(key, "School safe copy");
  const firstProof = await recoveryEnvelopeProof(first.code, first.envelope);
  const secondProof = await recoveryEnvelopeProof(second.code, second.envelope);
  assert.equal(await recoveryProofCommitment(firstProof), first.envelope.proofCommitment);
  assert.equal(await recoveryProofCommitment(secondProof), second.envelope.proofCommitment);
  assert.notEqual(first.envelope.proofCommitment, second.envelope.proofCommitment);
  assert.notEqual(await recoveryProofCommitment(firstProof), second.envelope.proofCommitment);
  assert.notEqual(await recoveryProofCommitment(await recoveryEnvelopeProof(second.code, first.envelope)), first.envelope.proofCommitment);
  assert.notEqual(await recoveryProofCommitment(await recoveryEnvelopeProof(first.code, {...first.envelope, label: "changed"})), first.envelope.proofCommitment);
});
