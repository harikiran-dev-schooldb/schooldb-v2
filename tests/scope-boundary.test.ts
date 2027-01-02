import { test } from "node:test";
import assert from "node:assert/strict";
import { mayEnterScopedOperation } from "../src/lib/authorization/scope-boundary.ts";
import { isModuleEnabledForSchool } from "../src/lib/staff-permissions.ts";
import { isMemberSchoolPathAllowed } from "../src/lib/navigation-access.ts";
test("newly narrowed staff scopes cannot fall through to legacy school-wide queries", () => {
  for (const role of ["ACCOUNTANT", "RECEPTIONIST", "TEACHER"]) for (const level of ["CLASS", "SECTION", "OWN"] as const) {
    assert.equal(mayEnterScopedOperation(role, level, "/api/v1/fee-payments", "GET", "school"), false);
    assert.equal(mayEnterScopedOperation(role, level, "/api/v1/students", "GET", "school"), false);
    assert.equal(mayEnterScopedOperation(role, level, null, null, "school"), false);
    assert.equal(mayEnterScopedOperation(role, level, "/api/v1/fee-payments/id/void", "POST", "school"), true);
    assert.equal(mayEnterScopedOperation(role, level, "/api/v1/fee-payments/id/void", "GET", "school"), false);
  }
});
test("existing teacher assignment and self-service boundaries remain independent", () => {
  assert.equal(mayEnterScopedOperation("TEACHER", "ASSIGNED", "/api/v1/attendance", "POST", "school"), true);
  assert.equal(mayEnterScopedOperation("PARENT", "OWN", "/api/v1/my/children", "GET", "school"), true);
  assert.equal(mayEnterScopedOperation("STUDENT", "OWN", "/api/v1/my/records", "GET", "school"), true);
});
test("financial approval navigation resolves for its authorized base roles", () => {
  const school = { routeAccessRestricted: true, allowedRoutes: ["fees/payments"] };
  assert.equal(isMemberSchoolPathAllowed(school, { role: "ACCOUNTANT", permissions: [], customPermissionsEnabled: false }, "/school/fees/approvals", "school"), true);
  assert.equal(isMemberSchoolPathAllowed(school, { role: "TEACHER", permissions: ["FEES:MANAGE"], customPermissionsEnabled: true }, "/school/fees/approvals", "school"), false);
});

test("payroll-only schools can reach approval controls without enabling the fees module", () => {
  const school = { routeAccessRestricted: true, allowedRoutes: ["staff-operations"] };
  const actor = { role: "SCHOOL_ADMIN", permissions: [], customPermissionsEnabled: false };
  assert.equal(isModuleEnabledForSchool(school, "FEES"), false);
  assert.equal(isModuleEnabledForSchool(school, "STAFF"), true);
  assert.equal(isMemberSchoolPathAllowed(school, actor, "/school/fees/approvals", "school"), true);
});
