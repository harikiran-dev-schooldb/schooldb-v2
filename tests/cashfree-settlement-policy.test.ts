import assert from "node:assert/strict";
import test from "node:test";
import { canNotifyFeePayment, confirmedCashfreePaymentReference } from "../src/features/online-payments/cashfree-settlement-policy.ts";

test("checkout attempts, pending and failed payments cannot produce receipt references", () => {
  for (const status of ["ACTIVE", "EXPIRED", "TERMINATED"]) assert.equal(confirmedCashfreePaymentReference(status, [{ payment_status: "SUCCESS", cf_payment_id: "123" }]), null);
  for (const payments of [[], [{ payment_status: "PENDING", cf_payment_id: "123" }], [{ payment_status: "FAILED", cf_payment_id: "123" }], [{ payment_status: "SUCCESS" }]]) assert.equal(confirmedCashfreePaymentReference("PAID", payments), null);
});
test("a paid order requires an actual successful provider payment id", () => {
  assert.equal(confirmedCashfreePaymentReference("PAID", [{ payment_status: "FAILED", cf_payment_id: 1 }, { payment_status: "SUCCESS", cf_payment_id: 12345 }]), "12345");
});
test("online success notifications require a settled linked Cashfree order", () => {
  assert.equal(canNotifyFeePayment({ status: "PENDING", paymentMode: "ONLINE" }), false);
  assert.equal(canNotifyFeePayment({ status: "SUCCESS", paymentMode: "ONLINE" }), false);
  assert.equal(canNotifyFeePayment({ status: "SUCCESS", paymentMode: "ONLINE", cashfreeOrder: { status: "ACTIVE", providerPaymentId: "123" } }), false);
  assert.equal(canNotifyFeePayment({ status: "SUCCESS", paymentMode: "ONLINE", cashfreeOrder: { status: "PAID", providerPaymentId: null } }), false);
  assert.equal(canNotifyFeePayment({ status: "SUCCESS", paymentMode: "ONLINE", cashfreeOrder: { status: "PAID", providerPaymentId: "123" } }), true);
  assert.equal(canNotifyFeePayment({ status: "SUCCESS", paymentMode: "CASH" }), true);
});
