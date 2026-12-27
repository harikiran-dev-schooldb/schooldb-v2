import assert from "node:assert/strict";
import test from "node:test";

import {
  findPartialTermAllocations,
  formatGatewayPaymentRemarks,
  validatePartialTermPaymentPolicy,
} from "../src/features/fee-payments/partial-payment-policy.ts";

test("allows full payment of a term even when partial payments are disabled", () => {
  const result = validatePartialTermPaymentPolicy({
    allowPartialTermPayments: false,
    remarks: "",
    installments: [
      { id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 0 },
    ],
    allocations: [{ studentFeeInstallmentId: "t1", amount: 10000 }],
  });

  assert.deepEqual(result, { ok: true, isPartial: false, remarks: null });
});

test("allows settling the remaining balance of a previously partial term without remarks", () => {
  const result = validatePartialTermPaymentPolicy({
    allowPartialTermPayments: false,
    remarks: undefined,
    installments: [
      { id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 6000 },
    ],
    allocations: [{ studentFeeInstallmentId: "t1", amount: 4000 }],
  });

  assert.deepEqual(result, { ok: true, isPartial: false, remarks: null });
});

test("blocks partial payment with 403 when school has not permitted partial payments", () => {
  const result = validatePartialTermPaymentPolicy({
    allowPartialTermPayments: false,
    remarks: "Approved by principal for two installments",
    installments: [
      { id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 0 },
    ],
    allocations: [{ studentFeeInstallmentId: "t1", amount: 5000 }],
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.message, /Term 1/);
  }
});

test("blocks partial payment with 400 when permission is enabled but remarks are missing or too short", () => {
  for (const remarks of [undefined, "", "   ", "ok"]) {
    const result = validatePartialTermPaymentPolicy({
      allowPartialTermPayments: true,
      remarks,
      installments: [
        { id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 0 },
      ],
      allocations: [{ studentFeeInstallmentId: "t1", amount: 5000 }],
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.status, 400);
      assert.match(result.message, /remarks/i);
    }
  }
});

test("allows partial payment when permission is enabled and remarks explain why", () => {
  const result = validatePartialTermPaymentPolicy({
    allowPartialTermPayments: true,
    remarks: "Parent requested 2-part payment; approved by principal",
    installments: [
      { id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 0 },
      { id: "t2", name: "Term 2", payableAmount: 10000, paidAmount: 0 },
    ],
    allocations: [
      { studentFeeInstallmentId: "t1", amount: 10000 },
      { studentFeeInstallmentId: "t2", amount: 3000 },
    ],
  });

  assert.deepEqual(result, {
    ok: true,
    isPartial: true,
    remarks: "Parent requested 2-part payment; approved by principal",
  });
});

test("detects floating-point near-full amounts safely and reports partial remaining balance", () => {
  assert.deepEqual(
    findPartialTermAllocations(
      [{ id: "t1", name: "Term 1", payableAmount: 1000.3, paidAmount: 0.1 }],
      [{ studentFeeInstallmentId: "t1", amount: 1000.2 }],
    ),
    [],
  );

  assert.deepEqual(
    findPartialTermAllocations(
      [{ id: "t1", name: "Term 1", payableAmount: 10000, paidAmount: 2500 }],
      [{ studentFeeInstallmentId: "t1", amount: 5000 }],
    ),
    [{ installmentId: "t1", name: "Term 1", remainingBalance: 2500 }],
  );
});

test("formats gateway payment remarks with optional partial payment remark", () => {
  assert.equal(
    formatGatewayPaymentRemarks("Cashfree", "SDB-123", null),
    "Cashfree order SDB-123",
  );
  assert.equal(
    formatGatewayPaymentRemarks("Easebuzz", "SDB-EB-9", "Approved 2-part plan"),
    "Approved 2-part plan (Easebuzz order SDB-EB-9)",
  );
});
