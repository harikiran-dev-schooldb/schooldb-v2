import assert from "node:assert/strict";
import { test } from "node:test";
import { selectWorkspaceOption, workspacePage, workspaceFilterQuery } from "../src/lib/workspace-filter-policy.ts";

test("current academic year preferred and historical year must be authorized", () => {
  assert.equal(selectWorkspaceOption(["old", "active"], undefined, "active"), "active");
  assert.equal(selectWorkspaceOption(["old", "active"], "old", "active"), "old");
  assert.equal(selectWorkspaceOption(["old", "active"], "another-school", "active"), "active");
  assert.equal(selectWorkspaceOption(["latest", "old"], ["old"]), "latest");
  assert.equal(selectWorkspaceOption([], "old"), "");
});
test("pagination bounds invalid and out-of-range values", () => {
  assert.deepEqual(workspacePage("2", 25, 12), { page: 2, pages: 3, skip: 12, take: 12 });
  assert.equal(workspacePage("999", 25, 12).page, 3);
  assert.equal(workspacePage("-1", 25, 12).page, 1);
  assert.equal(workspacePage("3", 0, 12).skip, 0);
});
test("changing academic year clears dependent filters and page but preserves unrelated context", () => {
  assert.equal(workspaceFilterQuery("?academicYearId=old&exam=x&page=3&other=y", "academicYearId", "new", ["exam"]), "?academicYearId=new&other=y");
});
