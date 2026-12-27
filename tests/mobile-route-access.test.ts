import assert from "node:assert/strict";
import test from "node:test";

import { ADMISSIONS_ONLY_ROUTES, isAdmissionsPackageApiAllowed } from "../src/lib/route-access.ts";

const admissionsOnly = {
  routeAccessRestricted: true,
  moduleAccessRestricted: true,
  allowedRoutes: [...ADMISSIONS_ONLY_ROUTES],
};

const fullSchool = {
  routeAccessRestricted: true,
  moduleAccessRestricted: true,
  allowedRoutes: [
    "dashboard",
    "teacher/dashboard",
    "classes",
    "sections",
    "timetable",
    "homework",
    "exams",
    "notifications",
    "fees/dashboard",
    "fees/collection",
    "fees/outstanding",
    "fees/payments",
  ],
};

test("strict admissions-only schools remain blocked on unrelated mobile admin and teacher APIs", () => {
  for (const path of [
    "/api/v1/mobile/admin/timetable",
    "/api/v1/mobile/admin/fees",
    "/api/v1/mobile/admin/payments",
    "/api/v1/mobile/admin/outstanding-fees",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, path, "SCHOOL_ADMIN", "GET"), false, path);
  }
  assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, "/api/v1/mobile/admin/classes", "SCHOOL_ADMIN", "GET"), true);
  assert.equal(
    isAdmissionsPackageApiAllowed(
      { ...admissionsOnly, allowedRoutes: ["admissions"] },
      "/api/v1/mobile/admin/classes",
      "SCHOOL_ADMIN",
      "GET",
    ),
    false,
  );
  for (const path of [
    "/api/v1/mobile/teacher/dashboard",
    "/api/v1/mobile/teacher/profile",
    "/api/v1/mobile/teacher/homework",
    "/api/v1/mobile/teacher/results",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, path, "TEACHER", "GET"), false, path);
  }
  assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, "/api/v1/mobile/teacher/notices", "TEACHER", "GET"), true);
  assert.equal(
    isAdmissionsPackageApiAllowed(
      { ...admissionsOnly, allowedRoutes: ["admissions"] },
      "/api/v1/mobile/teacher/notices",
      "TEACHER",
      "GET",
    ),
    false,
  );
});

test("enabled strict school packages permit mapped mobile admin and teacher APIs", () => {
  for (const path of [
    "/api/v1/mobile/admin/classes",
    "/api/v1/mobile/admin/timetable",
    "/api/v1/mobile/admin/fees",
    "/api/v1/mobile/admin/payments",
    "/api/v1/mobile/admin/outstanding-fees",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(fullSchool, path, "SCHOOL_ADMIN", "GET"), true, path);
  }
  for (const path of [
    "/api/v1/mobile/teacher/dashboard",
    "/api/v1/mobile/teacher/profile",
    "/api/v1/mobile/teacher/notices",
    "/api/v1/mobile/teacher/homework",
    "/api/v1/mobile/teacher/homework/hw-1",
    "/api/v1/mobile/teacher/results",
    "/api/v1/mobile/teacher/results/sch-1",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(fullSchool, path, "TEACHER", "GET"), true, path);
  }
  assert.equal(isAdmissionsPackageApiAllowed(fullSchool, "/api/v1/mobile/teacher/dashboard", "SCHOOL_ADMIN", "GET"), false);
  assert.equal(isAdmissionsPackageApiAllowed(fullSchool, "/api/v1/mobile/teacher/homework", "TEACHER", "POST"), true);
});
