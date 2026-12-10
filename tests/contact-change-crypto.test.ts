import assert from "node:assert/strict";
import test from "node:test";

import { decryptContactChange, encryptContactChange, normalizeProposedContact, type ContactChangeBinding } from "../src/features/contact-access/change-crypto.ts";
import { exportContactRecipientPublicKey, generateContactRecipientKeyPair } from "../src/features/contact-access/delivery-crypto.ts";

const binding: ContactChangeBinding = { requestId: "request-a", schoolId: "school-a", studentId: "student-a", field: "fatherPhone", operation: "REPLACE", expectedRecordUpdatedAt: "2026-12-10T12:00:00.000Z", deviceId: "device-a" };

test("contact proposals are encrypted to a specific Principal device and revision", async () => {
  const device = await generateContactRecipientKeyPair();
  const identity = await exportContactRecipientPublicKey(device.publicKey);
  const encrypted = await encryptContactChange({ publicKeyJwk: identity.jwk, binding, value: "9876543210" });
  assert.equal(await decryptContactChange({ privateKey: device.privateKey, binding, ...encrypted }), "9876543210");
  await assert.rejects(decryptContactChange({ privateKey: device.privateKey, binding: { ...binding, expectedRecordUpdatedAt: "2026-12-10T12:01:00.000Z" }, ...encrypted }));
});

test("masked and empty proposals never overwrite contacts", () => {
  assert.equal(normalizeProposedContact("REPLACE", "+91 98765 43210"), "+919876543210");
  assert.equal(normalizeProposedContact("REMOVE", ""), null);
  assert.throws(() => normalizeProposedContact("REPLACE", "•••• ••••••"));
  assert.throws(() => normalizeProposedContact("ADD", ""));
});
