import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

import {
  classifyApiRequestPath,
  hasModuleAccess,
  isModuleEnabledForSchool,
  moduleForRoute,
  normalizeStaffPermissions,
  permissionLevelFor,
  permissionModulesForRequestPath,
  permissionPolicyForRequest,
  requiredAccessLevel,
} from "../src/lib/staff-permissions.ts";
import { CONFIGURABLE_ROUTES } from "../src/lib/route-access.ts";

test("normalizes module permissions and keeps the last level", () => {
  assert.deepEqual(
    normalizeStaffPermissions([
      "STUDENTS:VIEW",
      "STUDENTS:MANAGE",
      "FEES:VIEW",
      "USERS:MANAGE",
      "FEES:INVALID",
    ]),
    ["STUDENTS:MANAGE", "FEES:VIEW"],
  );
});

test("uses role presets until custom permissions are enabled", () => {
  const accountant = {
    role: "ACCOUNTANT",
    customPermissionsEnabled: false,
    permissions: [],
  };
  assert.equal(permissionLevelFor(accountant, "FEES"), "MANAGE");
  assert.equal(hasModuleAccess(accountant, "ATTENDANCE", "VIEW"), false);

  const custom = {
    ...accountant,
    customPermissionsEnabled: true,
    permissions: ["ATTENDANCE:VIEW"],
  };
  assert.equal(permissionLevelFor(custom, "FEES"), "NONE");
  assert.equal(hasModuleAccess(custom, "ATTENDANCE", "VIEW"), true);
  assert.equal(hasModuleAccess(custom, "ATTENDANCE", "MANAGE"), false);
});

test("maps pages and APIs to modules and access levels", () => {
  assert.deepEqual(
    permissionModulesForRequestPath("/demo/fees/collection", "demo"),
    ["FEES"],
  );
  assert.deepEqual(
    permissionModulesForRequestPath("/api/v1/transport", "demo"),
    ["TRANSPORT"],
  );
  assert.equal(requiredAccessLevel("GET"), "VIEW");
  assert.equal(requiredAccessLevel("POST"), "MANAGE");
  assert.deepEqual(
    permissionPolicyForRequest("/api/v1/student-enrollments/value", "demo", "GET"),
    { modules: ["STUDENT_RECORDS"], required: "VIEW", route: null },
  );
  assert.deepEqual(
    permissionPolicyForRequest("/api/v1/student-enrollments/value", "demo", "PUT"),
    { modules: ["STUDENT_RECORDS"], required: "MANAGE", route: null },
  );
});

test("global search is read-only and limited to searchable modules", () => {
  assert.deepEqual(
    permissionPolicyForRequest("/api/v1/search", "demo", "GET"),
    {
      modules: ["STUDENTS", "ADMISSIONS", "FEES", "ACADEMICS", "SUPPORT"],
      required: "VIEW",
      route: null,
    },
  );
});

test("shared academic lookups are readable without granting academic writes", () => {
  const readPolicy = permissionPolicyForRequest(
    "/api/v1/classes/options",
    "demo",
    "GET",
  );
  assert.equal(readPolicy?.required, "VIEW");
  assert.ok(readPolicy?.modules.includes("FEES"));
  assert.ok(readPolicy?.modules.includes("ATTENDANCE"));

  const writePolicy = permissionPolicyForRequest(
    "/api/v1/classes",
    "demo",
    "POST",
  );
  assert.deepEqual(writePolicy, {
    modules: ["ACADEMICS"],
    required: "MANAGE",
    route: null,
  });
});

test("report exports remain available to report viewers", () => {
  assert.deepEqual(
    permissionPolicyForRequest("/api/v1/report-exports", "demo", "POST"),
    { modules: ["REPORTS"], required: "VIEW", route: null },
  );
});

test("school entitlements are applied to delegated API modules", () => {
  const school = {
    routeAccessRestricted: true,
    allowedRoutes: ["fees/collection"],
  };
  assert.equal(isModuleEnabledForSchool(school, "FEES"), true);
  assert.equal(isModuleEnabledForSchool(school, "TRANSPORT"), false);
});

test("every configurable page is delegated or explicitly protected", () => {
  const protectedRoutes = new Set([
    "teacher/dashboard",
    "users",
    "audit-logs",
    "fees/approvals",
    "system",
    "setup",
    "notification-inbox",
    "settings",
  ]);

  for (const route of CONFIGURABLE_ROUTES) {
    assert.ok(
      moduleForRoute(route) || protectedRoutes.has(route) || route.startsWith("bulk-operations/"),
      `Route ${route} must be delegated or explicitly protected`,
    );
  }
});

function apiRouteFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? apiRouteFiles(path)
      : entry.name === "route.ts"
        ? [path]
        : [];
  });
}

test("every API route has an explicit access classification", () => {
  const root = "src/app/api/v1";
  for (const file of apiRouteFiles(root)) {
    const pathname = `/api/v1/${relative(root, file)}`
      .replaceAll("\\", "/")
      .replace(/\/route\.ts$/, "")
      .replace(/\[\.{3}[^\]]+\]/g, "value")
      .replace(/\[[^\]]+\]/g, "value");
    assert.notEqual(
      classifyApiRequestPath(pathname),
      "UNCLASSIFIED",
      `${pathname} needs an explicit API access classification`,
    );
  }
});


test("sensitive contact and rollout APIs retain explicit role-only service authorization", () => {
  for (const path of ["/api/v1/contact-access", "/api/v1/contact-changes", "/api/v1/contact-delivery", "/api/v1/privacy-rollout", "/api/v1/privacy/data-retention", "/api/v1/privacy/emergency-revocation", "/api/v1/privacy/principal-succession"]) {
    assert.equal(classifyApiRequestPath(path), "ROLE_ONLY", path);
    assert.equal(permissionPolicyForRequest(path, "demo", "GET"), null, path);
    assert.equal(permissionPolicyForRequest(path, "demo", "POST"), null, path);
    assert.equal(classifyApiRequestPath(path + "-unknown"), "UNCLASSIFIED", path);
  }
});

test("support templates require SUPPORT view to read and manage to edit", () => {
  const path = "/api/v1/support/templates";
  assert.equal(classifyApiRequestPath(path), "DELEGATED");
  assert.deepEqual(permissionPolicyForRequest(path, "demo", "GET"), { modules: ["SUPPORT"], required: "VIEW", route: null });
  assert.deepEqual(permissionPolicyForRequest(path, "demo", "PUT"), { modules: ["SUPPORT"], required: "MANAGE", route: null });
  const viewer = { role: "ACCOUNTANT", customPermissionsEnabled: true, permissions: ["SUPPORT:VIEW"] };
  assert.equal(hasModuleAccess(viewer, "SUPPORT", "VIEW"), true);
  assert.equal(hasModuleAccess(viewer, "SUPPORT", "MANAGE"), false);
  assert.equal(hasModuleAccess({ ...viewer, permissions: ["SUPPORT:MANAGE"] }, "SUPPORT", "MANAGE"), true);
  assert.equal(hasModuleAccess({ ...viewer, permissions: [] }, "SUPPORT", "VIEW"), false);
});
