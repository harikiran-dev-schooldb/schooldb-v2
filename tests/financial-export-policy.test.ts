import { isMemberRouteAllowed } from "../src/lib/navigation-access.ts";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { assertExportAccess } from "../src/features/reports/export-policy.ts";
const school = { moduleAccessRestricted: false, routeAccessRestricted: false, allowedRoutes: [] };
test("sensitive exports reject inactive accounts and all non-admin base roles", () => {
  for (const role of ["ACCOUNTANT", "TEACHER", "RECEPTIONIST", "PARENT", "STUDENT"]) assert.throws(() => assertExportAccess({ role, isActive: true, school, customPermissionsEnabled: true, permissions: ["FEES:MANAGE", "REPORTS:MANAGE"] }), /authorization/);
  assert.throws(() => assertExportAccess({ role: "SCHOOL_ADMIN", isActive: false, school, customPermissionsEnabled: false, permissions: [] }), /authorization/);
  assert.doesNotThrow(() => assertExportAccess({ role: "SCHOOL_ADMIN", isActive: true, school, customPermissionsEnabled: false, permissions: [] }));
});

test("school-wide analytics cannot bypass assigned scopes via a module override", () => {
  const teacher = { role: "TEACHER", customPermissionsEnabled: true, permissions: ["REPORTS:MANAGE"] };
  assert.equal(isMemberRouteAllowed(teacher, "reports"), false);
  assert.equal(isMemberRouteAllowed(teacher, "management-analytics"), false);
  const source = readFileSync(new URL("../src/features/reports/report-export.service.ts", import.meta.url), "utf8");
  assert.ok(source.includes("ensureExportApproval"));
  const worker = source.slice(source.indexOf("export async function processPendingReportExports"));
  assert.ok(worker.includes("NOT EXISTS"));
  assert.ok(worker.includes('g."schoolId" = j."schoolId"'));
});
