import assert from "node:assert/strict";
import { test } from "node:test";
import { familyWorkspaceQuery, familyViewIncludes, chooseFamilyOption, familyPageItems } from "../src/features/family/mobile-workspace-policy.ts";

test("legacy callers retain the full response; scoped callers load only their section", () => {
  const legacy = familyWorkspaceQuery(new URLSearchParams());
  assert.equal(legacy.view, null);
  assert.equal(familyViewIncludes(legacy.view, "ATTENDANCE"), true);
  const scoped = familyWorkspaceQuery(new URLSearchParams("view=ATTENDANCE&month=2026-12&academicYearId=year"));
  assert.equal(scoped.view, "ATTENDANCE");
  assert.equal(scoped.month, "2026-12");
  assert.equal(scoped.year, "year");
  assert.equal(familyViewIncludes(scoped.view, "ATTENDANCE"), true);
  assert.equal(familyViewIncludes(scoped.view, "FEES", "HOME"), false);
});
test("latest eligible exam is default and arbitrary IDs cannot expand candidate scope", () => {
  const choices = [{ id: "latest" }, { id: "old" }];
  assert.equal(chooseFamilyOption(choices, "other-school")?.id, "latest");
  assert.equal(chooseFamilyOption(choices, "old")?.id, "old");
  assert.equal(chooseFamilyOption([], "anything"), null);
});
test("page bounds and one-extra-row pagination", () => {
  assert.equal(familyWorkspaceQuery(new URLSearchParams("page=-2")).page, 1);
  assert.equal(familyWorkspaceQuery(new URLSearchParams("page=99999")).page, 10000);
  assert.equal(familyWorkspaceQuery(new URLSearchParams("page=2")).skip, 20);
  assert.deepEqual(familyPageItems([1, 2, 3], 2), { items: [1, 2], hasNext: true });
  assert.deepEqual(familyPageItems([1], 2), { items: [1], hasNext: false });
});
