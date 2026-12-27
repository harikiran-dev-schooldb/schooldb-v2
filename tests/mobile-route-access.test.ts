import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  ADMISSIONS_ONLY_ROUTES,
  SCHOOL_MODULES,
  isAdmissionsPackageApiAllowed,
} from "../src/lib/route-access.ts";

const admissionsOnly = {
  routeAccessRestricted: true,
  moduleAccessRestricted: true,
  allowedRoutes: [...ADMISSIONS_ONLY_ROUTES],
};

const allModuleRoutes = Array.from(
  new Set(SCHOOL_MODULES.flatMap((module) => [...module.routes])),
);

const fullSchool = {
  routeAccessRestricted: true,
  moduleAccessRestricted: true,
  allowedRoutes: allModuleRoutes,
};

function findMobileRouteFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...findMobileRouteFiles(full));
    else if (entry.name === "route.ts") results.push(full);
  }
  return results.sort();
}

test("strict admissions-only schools remain blocked on unrelated mobile admin and teacher APIs", () => {
  for (const apiPath of [
    "/api/v1/mobile/admin/timetable",
    "/api/v1/mobile/admin/fees",
    "/api/v1/mobile/admin/payments",
    "/api/v1/mobile/admin/outstanding-fees",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, apiPath, "SCHOOL_ADMIN", "GET"), false, apiPath);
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
  for (const apiPath of [
    "/api/v1/mobile/teacher/dashboard",
    "/api/v1/mobile/teacher/profile",
    "/api/v1/mobile/teacher/homework",
    "/api/v1/mobile/teacher/results",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(admissionsOnly, apiPath, "TEACHER", "GET"), false, apiPath);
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
  for (const apiPath of [
    "/api/v1/mobile/admin/classes",
    "/api/v1/mobile/admin/timetable",
    "/api/v1/mobile/admin/fees",
    "/api/v1/mobile/admin/payments",
    "/api/v1/mobile/admin/outstanding-fees",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(fullSchool, apiPath, "SCHOOL_ADMIN", "GET"), true, apiPath);
  }
  for (const apiPath of [
    "/api/v1/mobile/teacher/dashboard",
    "/api/v1/mobile/teacher/profile",
    "/api/v1/mobile/teacher/notices",
    "/api/v1/mobile/teacher/homework",
    "/api/v1/mobile/teacher/homework/hw-1",
    "/api/v1/mobile/teacher/results",
    "/api/v1/mobile/teacher/results/sch-1",
  ]) {
    assert.equal(isAdmissionsPackageApiAllowed(fullSchool, apiPath, "TEACHER", "GET"), true, apiPath);
  }
  assert.equal(isAdmissionsPackageApiAllowed(fullSchool, "/api/v1/mobile/teacher/dashboard", "SCHOOL_ADMIN", "GET"), false);
  assert.equal(isAdmissionsPackageApiAllowed(fullSchool, "/api/v1/mobile/teacher/homework", "TEACHER", "POST"), true);
});

test("contract: every tenant-gated backend mobile route is explicitly mapped in route-access.ts", () => {
  const mobileApiRoot = path.join(process.cwd(), "src/app/api/v1/mobile");
  const routeFiles = findMobileRouteFiles(mobileApiRoot);
  assert.ok(routeFiles.length > 0, "Expected mobile API route files to exist");

  for (const file of routeFiles) {
    const source = fs.readFileSync(file, "utf8");
    const usesTenantGuard = /\b(requireRole|requireTenant)\s*\(/.test(source);
    if (!usesTenantGuard) continue;

    const relative = path.relative(path.join(process.cwd(), "src/app"), file);
    const routePattern = "/" + path.dirname(relative).replace(/\\/g, "/");
    const samplePath = routePattern.replace(/\[[^\]]+\]/g, "sample-id");
    const role = samplePath.includes("/mobile/teacher/") ? "TEACHER" : "SCHOOL_ADMIN";
    const method = /\bexport\s+async\s+function\s+GET\b/.test(source) ? "GET" : "POST";

    assert.equal(
      isAdmissionsPackageApiAllowed(fullSchool, samplePath, role, method),
      true,
      `Unmapped tenant-gated mobile route: ${method} ${samplePath} (role=${role}) in ${relative}`,
    );
  }
});
