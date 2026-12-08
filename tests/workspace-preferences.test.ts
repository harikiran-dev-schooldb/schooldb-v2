import assert from "node:assert/strict";
import test from "node:test";
import { parseWorkspacePreferences, updateWorkspacePreferences, workspacePreferenceKey } from "../src/lib/workspace-preferences.ts";

const allowed = new Set(["dashboard", "attendance", "admissions", "fees/dashboard"]);
test("preferences remove unauthorized, duplicate and malformed entries", () => {
  assert.deepEqual(parseWorkspacePreferences(JSON.stringify({ pinned: ["dashboard", "students/secret", "dashboard", 42], recent: ["attendance", "other-school/students"] }), allowed), { pinned: ["dashboard"], recent: ["attendance"] });
  assert.deepEqual(parseWorkspacePreferences("{", allowed), { pinned: [], recent: [] });
});
test("pin and visit only persist currently authorized static routes", () => {
  let value = parseWorkspacePreferences(null, allowed);
  value = updateWorkspacePreferences(value, "attendance", "pin", allowed);
  value = updateWorkspacePreferences(value, "admissions", "visit", allowed);
  value = updateWorkspacePreferences(value, "dashboard", "visit", allowed);
  value = updateWorkspacePreferences(value, "admissions", "visit", allowed);
  value = updateWorkspacePreferences(value, "students/private", "pin", allowed);
  assert.deepEqual(value, { pinned: ["attendance"], recent: ["admissions", "dashboard"] });
  assert.deepEqual(updateWorkspacePreferences(value, "attendance", "pin", allowed).pinned, []);
});
test("preference keys isolate memberships and schools", () => {
  assert.notEqual(workspacePreferenceKey("a", "m"), workspacePreferenceKey("b", "m"));
  assert.notEqual(workspacePreferenceKey("a", "m"), workspacePreferenceKey("a", "n"));
  assert.notEqual(workspacePreferenceKey("a:b", "c"), workspacePreferenceKey("a", "b:c"));
});
