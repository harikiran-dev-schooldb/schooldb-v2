import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dispatchApprovedRefund } from "../src/features/finance-governance/refund-dispatch.ts";

type Governance = Parameters<typeof dispatchApprovedRefund>[0];
const actor = { schoolId: "school", userId: "staff" };
test("refund transport is never called if live authorization fails", async () => {
  let sent = false;
  const governance = { claimRefund: async () => { throw new Error("Access revoked"); } } as unknown as Governance;
  await assert.rejects(dispatchApprovedRefund(governance, actor, "request", async () => { sent = true; }), /revoked/);
  assert.equal(sent, false);
});
test("an uncertain refund transport attempt releases its lease with the matching token", async () => {
  const released: unknown[][] = [];
  const governance = {
    claimRefund: async () => ({ completed: false, refund: { id: "refund", providerRefundId: "stable-id" }, token: "claim-token" }),
    releaseRefund: async (...args: unknown[]) => { released.push(args); },
  } as unknown as Governance;
  await assert.rejects(dispatchApprovedRefund(governance, actor, "request", async command => {
    assert.equal(command.providerRefundId, "stable-id");
    throw new Error("Uncertain network result");
  }), /Uncertain/);
  assert.deepEqual(released, [["school", "refund", "claim-token", "UNCERTAIN"]]);
});
test("completed refunds return without sending another provider request", async () => {
  const governance = { claimRefund: async () => ({ completed: true, refund: { id: "refund", status: "SUCCESS" } }) } as unknown as Governance;
  const result = await dispatchApprovedRefund(governance, actor, "request", async () => { throw new Error("must not send"); });
  assert.equal(result.status, "SUCCESS");
});
test("scheduled/provider reconciliation cannot initiate a refund outside approved dispatch", () => {
  const source = readFileSync(new URL("../src/features/online-payments/services/cashfree-payment.service.ts", import.meta.url), "utf8");
  const reconciliation = source.slice(source.indexOf("  async reconcileOrder("), source.indexOf("  async reconcileStale("));
  assert.ok(reconciliation.includes("applyProviderRefund"));
  assert.ok(!reconciliation.includes("createCashfreeRefund"));
  assert.ok(source.includes("dispatchApprovedRefund(financeGovernance, actor, approvalRequestId"));
});
