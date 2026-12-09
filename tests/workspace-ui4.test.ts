import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { workspacePages } from "../src/lib/workspace-navigation.ts";

const school = { slug: "demo", routeAccessRestricted: true, allowedRoutes: ["admissions", "queries", "notification-inbox"] };
const admin = { role: "SCHOOL_ADMIN", customPermissionsEnabled: false, permissions: [] };

test("restricted workspace shortcuts never include disabled fees or students", () => {
  const pages = workspacePages(school, admin).map(page => page.href);
  assert.ok(pages.includes("admissions"));
  assert.ok(pages.includes("queries"));
  assert.ok(!pages.includes("fees/dashboard"));
  assert.ok(!pages.includes("students"));
  assert.ok(!pages.includes("schools"));
});

test("teacher shortcuts honor teacher feature restrictions", () => {
  const teacher = { ...admin, role: "TEACHER" };
  const pages = workspacePages({ ...school, routeAccessRestricted: false }, teacher, null).map(page => page.href);
  assert.ok(!pages.includes("students"));
  assert.ok(!pages.includes("attendance"));
  assert.ok(!pages.includes("admissions"));
});

test("workspace UI shares loading, filters and table controls", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  assert.match(read("src/components/layout/AppSidebar.tsx"), /useLinkStatus/);
  assert.match(read("src/components/layout/AppSidebar.tsx"), /menuOverride/);
  assert.match(read("src/app/[schoolSlug]/(app)/loading.tsx"), /aria-busy="true"/);
  assert.match(read("src/components/datagrid/DataGrid.tsx"), /sticky top-0/);
  assert.match(read("src/features/admissions/AdmissionWorkspaceUI.tsx"), /WorkspaceFilterSelect as AdmissionSelect/);
  assert.match(read("src/app/[schoolSlug]/(app)/queries/page.tsx"), /WorkspaceFilterSelect/);
  assert.match(read("src/components/layout/MobileNavigationDock.tsx"), /workspacePages/);
  assert.match(read("src/features/search/GlobalSearch.tsx"), /workspacePages/);
});
