import assert from "node:assert/strict";
import test from "node:test";

import { isAdmissionsPackageApiAllowed } from "../src/lib/route-access.ts";
import { classifyApiRequestPath } from "../src/lib/staff-permissions.ts";
import { isPublicPath } from "../src/lib/tenant-context.ts";

const path = "/api/v1/mobile/admin/command-centre";
const school = {
  routeAccessRestricted: true,
  moduleAccessRestricted: true,
  allowedRoutes: ["messages"],
};

test("command centre is a protected role-only endpoint", () => {
  assert.equal(classifyApiRequestPath(path), "ROLE_ONLY");
  assert.equal(isPublicPath(path), false);
});

test("strict school packages permit only administrator reads when a relevant route is enabled", () => {
  assert.equal(isAdmissionsPackageApiAllowed(school, path, "SCHOOL_ADMIN", "GET"), true);
  assert.equal(isAdmissionsPackageApiAllowed(school, path, "SUPER_ADMIN", "GET"), true);
  for (const role of ["TEACHER", "PARENT", "ACCOUNTANT", "RECEPTIONIST"]) {
    assert.equal(isAdmissionsPackageApiAllowed(school, path, role, "GET"), false, role);
  }
  assert.equal(isAdmissionsPackageApiAllowed(school, path, "SCHOOL_ADMIN", "POST"), false);
  assert.equal(isAdmissionsPackageApiAllowed({ ...school, allowedRoutes: ["dashboard"] }, path, "SCHOOL_ADMIN", "GET"), false);
});
