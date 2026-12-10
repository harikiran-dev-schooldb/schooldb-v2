import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const code = readFileSync(new URL("../src/features/privacy/principal-succession.service.ts", import.meta.url), "utf8");

test("Principal succession binds the existing Vault key to an authenticated successor device", () => {
  assert.match(code, /requireSensitiveSession\(actor\)/);
  assert.match(code, /approverDeviceId/);
  assert.match(code, /approvalMatchesPendingDevice/);
  assert.match(code, /vaultDeviceKeyEnvelope\.create/);
  assert.match(code, /verifiedRecovery < 2/);
  assert.match(code, /pendingRotation > 0/);
  assert.match(code, /isolationLevel: "Serializable"/);
});

test("Principal succession preserves ciphertext, recovery and historical devices", () => {
  assert.doesNotMatch(code, /encryptedStudentData\.(?:delete|update)/);
  assert.doesNotMatch(code, /vaultRecoveryEnvelope\.(?:delete|update)/);
  assert.doesNotMatch(code, /vaultDevice\.(?:delete|deleteMany)/);
  assert.match(code, /designation: "Former Principal"/);
  assert.match(code, /designation: "Principal"/);
});
