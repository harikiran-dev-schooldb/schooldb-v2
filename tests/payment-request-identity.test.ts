import { test } from "node:test";
import assert from "node:assert/strict";
import { paymentPayloadIdentity, isPaymentRequestKey } from "../src/features/fee-payments/payment-request-identity.ts";
const input = { studentEnrollmentId: "student", paymentDate: "2026-12-13", paymentMode: "CASH", allocations: [{ studentFeeInstallmentId: "b", amount: 20 }, { studentFeeInstallmentId: "a", amount: 10 }] };
test("same logical payment has a stable retry identity", () => {
  assert.equal(paymentPayloadIdentity(input), paymentPayloadIdentity({ ...input, allocations: [...input.allocations].reverse(), remarks: " " }));
  assert.notEqual(paymentPayloadIdentity(input), paymentPayloadIdentity({ ...input, studentEnrollmentId: "other" }));
  assert.notEqual(paymentPayloadIdentity(input), paymentPayloadIdentity({ ...input, allocations: [{ studentFeeInstallmentId: "b", amount: 21 }] }));
  assert.notEqual(paymentPayloadIdentity(input), paymentPayloadIdentity({ ...input, paymentMode: "UPI" }));
});
test("only UUID v4 is accepted for payment retries", () => {
  assert.equal(isPaymentRequestKey("12345678-abcd-4abc-8abc-123456789abc"), true);
  assert.equal(isPaymentRequestKey("12345678-abcd-1abc-8abc-123456789abc"), false);
  assert.equal(isPaymentRequestKey("retry"), false);
});
