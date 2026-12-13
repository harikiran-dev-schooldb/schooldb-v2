import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePendingPaymentAttempt } from "../src/features/fee-payments/pending-payment-attempt.ts";
test("stored payment recovery accepts only the minimal UUID and digest", () => {
  const key = "12345678-abcd-4abc-8abc-123456789abc";
  const fingerprint = "a".repeat(64);
  assert.deepEqual(parsePendingPaymentAttempt(JSON.stringify({ key, fingerprint, extra: "ignored" })), { key, fingerprint });
  assert.equal(parsePendingPaymentAttempt(null), null);
  assert.throws(() => parsePendingPaymentAttempt(JSON.stringify({ key, fingerprint: "raw payment details" })));
  assert.throws(() => parsePendingPaymentAttempt("{}"));
});
