import { test } from "node:test";
import assert from "node:assert/strict";
import { provisionOutcome, MAX_PROVISION_ATTEMPTS } from "../src/features/auth/account-provision-policy.ts";

test("provisioning completes or blocks without automatic retries", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  assert.equal(provisionOutcome("PROVISIONED", 1, now).status, "READY");
  assert.equal(provisionOutcome("SKIPPED", 1, now).status, "BLOCKED");
});
test("failed attempts are delayed and eventually stop", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  const retry = provisionOutcome("FAILED", 1, now);
  assert.equal(retry.status, "PENDING");
  assert.equal(retry.nextAttemptAt.getTime() - now.getTime(), 120_000);
  assert.equal(provisionOutcome("FAILED", MAX_PROVISION_ATTEMPTS, now).status, "FAILED");
});
