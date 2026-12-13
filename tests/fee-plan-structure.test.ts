import { test } from "node:test";
import assert from "node:assert/strict";
import { hasFeePlanFinancialLinks, sameFeePlanStructure } from "../src/features/fees/fee-plan-structure.ts";
const empty = { installments: 0, customInstallments: 0, studentFees: 0, studentFeeItems: 0 };
test("all financial links lock fee plan structure", () => {
  assert.equal(hasFeePlanFinancialLinks([{ _count: empty }]), false);
  for (const key of Object.keys(empty)) assert.equal(hasFeePlanFinancialLinks([{ _count: { ...empty, [key]: 1 } }]), true);
});
test("financial structure comparison ignores ordering and decimal representation only", () => {
  const item = { feeCategoryId: "fee", frequency: "CUSTOM", amount: "10.00", mandatory: true };
  const other = { ...item, feeCategoryId: "other" };
  assert.equal(sameFeePlanStructure([item,other], [other,{ ...item, amount: 10 }]), true);
  assert.equal(sameFeePlanStructure([item], [{ ...item, amount: 11 }]), false);
  assert.equal(sameFeePlanStructure([item], [{ ...item, mandatory: false }]), false);
});
