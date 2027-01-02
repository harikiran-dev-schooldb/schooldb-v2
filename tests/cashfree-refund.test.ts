import { hasConflictingProviderRefund, type CashfreeRefund } from "../src/features/online-payments/cashfree-refund-contract.ts";
import assert from "node:assert/strict";
import test from "node:test";

import {
  cashfreeRefundPath,
  cashfreeRefundPayload,
} from "../src/features/online-payments/cashfree-refund-contract.ts";

test("builds the Cashfree refund endpoint with an encoded order id", () => {
  assert.equal(
    cashfreeRefundPath("ORDER/001"),
    "/orders/ORDER%2F001/refunds",
  );
});

test("builds the Cashfree standard refund payload", () => {
  assert.deepEqual(
    cashfreeRefundPayload({
      refundId: "REF-001",
      amount: 750,
      note: "Duplicate collection",
    }),
    {
      refund_id: "REF-001",
      refund_amount: 750,
      refund_note: "Duplicate collection",
      refund_speed: "STANDARD",
    },
  );
});

test("full refund dispatch rejects other pending/successful/unknown provider refund identities", () => {
  for (const status of ["PENDING", "SUCCESS", "UNKNOWN"]) assert.equal(hasConflictingProviderRefund([{ refund_id: "other", refund_status: status } as CashfreeRefund], "current"), true);
  assert.equal(hasConflictingProviderRefund([{ refund_id: "current", refund_status: "SUCCESS" } as CashfreeRefund], "current"), false);
});
test("terminal failed/cancelled provider identities do not authorize a dispatch by themselves", () => {
  for (const status of ["FAILED", "CANCELLED"]) assert.equal(hasConflictingProviderRefund([{ refund_id: "old", refund_status: status } as CashfreeRefund], "current"), false);
});
