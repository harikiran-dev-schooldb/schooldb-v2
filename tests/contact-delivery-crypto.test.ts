import assert from "node:assert/strict";
import test from "node:test";

import { contactDeliveryExpiry, decryptContactDelivery, encryptContactDelivery, exportContactRecipientPublicKey, generateContactRecipientKeyPair, type ContactDeliveryBinding } from "../src/features/contact-access/delivery-crypto.ts";

test("delivery lifetime never extends the Principal inbox deadline", (t) => {
  t.mock.method(Date, "now", () => 1_800_000_000_000);
  assert.equal(Date.parse(contactDeliveryExpiry()), Date.now() + 25_000);
  assert.equal(Date.parse(contactDeliveryExpiry(25_000, Date.now() + 1_000)), Date.now() + 1_000);
  assert.throws(() => contactDeliveryExpiry(25_000, Date.now()), /expired/);
  assert.throws(() => contactDeliveryExpiry(25_000, Number.NaN), /expired/);
});

const binding: ContactDeliveryBinding = {
  requestId: "request-a", recipientMembershipId: "member-a", recipientSessionFingerprint: "a".repeat(64),
  schoolId: "school-a", studentId: "student-a", field: "fatherPhone", keyVersion: 4,
  expiresAt: "2026-12-10T12:00:30.000Z",
};

test("single-field delivery is recipient encrypted and fully context bound", async () => {
  const recipient = await generateContactRecipientKeyPair();
  const publicIdentity = await exportContactRecipientPublicKey(recipient.publicKey);
  const encrypted = await encryptContactDelivery({ publicKeyJwk: publicIdentity.jwk, binding, value: "9876543210" });
  assert.equal(await decryptContactDelivery({ privateKey: recipient.privateKey, binding, ...encrypted }), "9876543210");
  await assert.rejects(decryptContactDelivery({ privateKey: recipient.privateKey, binding: { ...binding, schoolId: "school-b" }, ...encrypted }));
  await assert.rejects(decryptContactDelivery({ privateKey: recipient.privateKey, binding: { ...binding, field: "motherPhone" }, ...encrypted }));
  await assert.rejects(decryptContactDelivery({ privateKey: recipient.privateKey, binding: { ...binding, recipientSessionFingerprint: "b".repeat(64) }, ...encrypted }));
});

test("a different recipient cannot decrypt the field delivery", async () => {
  const recipient = await generateContactRecipientKeyPair();
  const other = await generateContactRecipientKeyPair();
  const publicIdentity = await exportContactRecipientPublicKey(recipient.publicKey);
  const encrypted = await encryptContactDelivery({ publicKeyJwk: publicIdentity.jwk, binding, value: "9876543210" });
  await assert.rejects(decryptContactDelivery({ privateKey: other.privateKey, binding, ...encrypted }));
});
