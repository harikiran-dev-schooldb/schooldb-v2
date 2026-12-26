import assert from "node:assert/strict";
import test from "node:test";
import {
  allocateVirtualCreditFifo,
  buildVirtualAccountNumber,
  buildVirtualUpiId,
} from "../src/features/online-payments/virtual-account.ts";

test("buildVirtualAccountNumber and buildVirtualUpiId normalize alphanumeric identifiers", () => {
  assert.equal(buildVirtualAccountNumber("schdb", "DEMO-2026/001"), "SCHDBDEMO2026001");
  assert.equal(
    buildVirtualUpiId("SCHDB", "DEMO-2026/001", "@icici"),
    "schdb.demo2026001@icici",
  );
  assert.equal(buildVirtualUpiId("SCHDB", "001", ""), null);
});

test("allocateVirtualCreditFifo pays oldest due installments first", () => {
  const result = allocateVirtualCreditFifo(
    [
      { id: "inst-2", dueDate: new Date("2026-08-01"), balanceAmount: 5000 },
      { id: "inst-1", dueDate: new Date("2026-06-01"), balanceAmount: 3000 },
    ],
    4500,
  );

  assert.deepEqual(result.allocations, [
    { installmentId: "inst-1", amount: 3000 },
    { installmentId: "inst-2", amount: 1500 },
  ]);
  assert.equal(result.unallocatedAmount, 0);
});
