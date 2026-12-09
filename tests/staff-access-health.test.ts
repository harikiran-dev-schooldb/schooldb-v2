import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeStaffAccess } from "../src/features/users/staff-access-health.ts";

const account = { role: "TEACHER", isActive: true, phone: "9876543210", email: "teacher@example.org", emailStatus: "VERIFIED" };

test("staff access coverage excludes disabled accounts and reserved addresses", () => {
  const summary = summarizeStaffAccess([
    account,
    { ...account, role: "ACCOUNTANT", phone: "", email: "account_a@schooldb.example.com" },
    { ...account, email: "", emailStatus: "NOT_REGISTERED" },
    { ...account, isActive: false, phone: "", email: "" },
  ]);
  assert.equal(summary.active, 3);
  assert.equal(summary.disabled, 1);
  assert.equal(summary.mobileCoverage, 67);
  assert.equal(summary.emailCoverage, 33);
  assert.equal(summary.missingBoth, 1);
  assert.equal(summary.roles[0].role, "ACCOUNTANT");
  assert.equal(summary.roles[0].missingBoth, 1);
});

test("registered, confirmed and first-use email counts stay distinct", () => {
  const summary = summarizeStaffAccess([
    account,
    { ...account, emailStatus: "PENDING" },
    { ...account, emailStatus: "EXISTING" },
    { ...account, email: "invalid", phone: "1234" },
  ]);
  assert.equal(summary.emailRegistered, 3);
  assert.equal(summary.emailConfirmed, 1);
  assert.equal(summary.emailFirstUse, 1);
  assert.equal(summary.missingBoth, 1);
});

test("empty or disabled-only schools have no coverage denominator", () => {
  for (const records of [[], [{ ...account, isActive: false }]]) {
    const summary = summarizeStaffAccess(records);
    assert.equal(summary.mobileCoverage, null);
    assert.equal(summary.emailCoverage, null);
    assert.deepEqual(summary.roles, []);
  }
});
