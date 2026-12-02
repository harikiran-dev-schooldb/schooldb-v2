import assert from "node:assert/strict";
import test from "node:test";

import {
  approvalMatchesPendingDevice,
  approveVaultDeviceSchema,
  requestVaultDeviceSchema,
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
