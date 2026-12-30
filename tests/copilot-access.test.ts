import assert from "node:assert/strict";
import test from "node:test";
import { copilotSnapshotAccess } from "../src/features/search/copilot-access.ts";

const school = { routeAccessRestricted: false, allowedRoutes: [] as string[] };
const member = { role: "SCHOOL_ADMIN", school, customPermissionsEnabled: false, permissions: [] as string[] };

test("copilot school aggregates are unavailable to family and student roles", () => {
  for (const role of ["PARENT", "STUDENT"]) {
    const access = copilotSnapshotAccess({ ...member, role });
    assert.equal(access.operational, false);
    for (const key of ["canStudents", "canAttendance", "canFees", "canStaff"] as const) assert.equal(access[key], false);
    assert.equal(access.canOpen("classes"), false);
  }
});

test("copilot applies school route restrictions even for administrators", () => {
  const access = copilotSnapshotAccess({ ...member, school: { routeAccessRestricted: true, allowedRoutes: ["dashboard"] } });
  assert.equal(access.operational, true);
  for (const key of ["canStudents", "canAttendance", "canFees", "canStaff"] as const) assert.equal(access[key], false);
});

test("copilot requires both role permission and delegated module access", () => {
  const access = copilotSnapshotAccess({ ...member, role: "ACCOUNTANT", customPermissionsEnabled: true, permissions: ["FEES:VIEW", "STAFF:VIEW", "ATTENDANCE:VIEW"] });
  assert.equal(access.canFees, true);
  assert.equal(access.canStaff, false);
  assert.equal(access.canAttendance, false);
  assert.equal(access.canStudents, false);
});

test("copilot retains enabled administrator aggregates", () => {
  const access = copilotSnapshotAccess(member);
  for (const key of ["canStudents", "canAttendance", "canFees", "canStaff"] as const) assert.equal(access[key], true);
});
