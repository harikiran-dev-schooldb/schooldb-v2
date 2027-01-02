import { test } from "node:test";
import assert from "node:assert/strict";
import { canDecideFinancialRequest, requiresFinancialApproval } from "../src/features/finance-governance/policy.ts";
import { createFinanceGovernanceService } from "../src/features/finance-governance/core.ts";
import type { PrismaClient } from "../src/generated/prisma/client.ts";

test("financial approval authority is independent of all seven base roles and maker identity", () => {
  for (const role of ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "RECEPTIONIST", "PARENT", "STUDENT"]) {
    assert.equal(canDecideFinancialRequest(role, "checker", "maker"), role === "SCHOOL_ADMIN");
    assert.equal(canDecideFinancialRequest(role, "maker", "maker"), false);
  }
});
test("accountants always need approval; configured thresholds include the boundary", () => {
  assert.equal(requiresFinancialApproval("ACCOUNTANT", false, 0, 100), true);
  assert.equal(requiresFinancialApproval("SCHOOL_ADMIN", true, 100, 100), true);
  assert.equal(requiresFinancialApproval("SCHOOL_ADMIN", true, 99, 100), false);
  assert.equal(requiresFinancialApproval("SCHOOL_ADMIN", false, 100, 0), false);
});
test("invalid monetary inputs fail before opening a transaction", async () => {
  const service = createFinanceGovernanceService({ $transaction: () => { throw new Error("must not transact"); } } as unknown as PrismaClient);
  for (const amount of [-1, NaN, Infinity, 0.001, 10000000000]) {
    await assert.rejects(service.submitConcession({ schoolId: "s", userId: "u" }, "i", amount), /monetary amount/);
  }
});
test("revoked school membership is rejected on the actual service path", async () => {
  const service = createFinanceGovernanceService({ $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ membership: { findFirst: async () => null } }) } as unknown as PrismaClient);
  await assert.rejects(service.submitConcession({ schoolId: "s", userId: "u" }, "i", 10), /access required/);
  await assert.rejects(service.decide({ schoolId: "s", userId: "u" }, "r", "APPROVED"), /access required/);
});
