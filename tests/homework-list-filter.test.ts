import assert from "node:assert/strict";
import test from "node:test";

import { homeworkListWhere } from "../src/features/homework/homework-list-filter.ts";

test("teacher homework search retains the assigned class and section scope", () => {
  const where = homeworkListWhere({
    schoolId: "school",
    search: "physics",
    teacherScope: [{ classId: "class-ix", sectionId: "section-b" }],
  });

  assert.equal(where.schoolId, "school");
  assert.deepEqual(where.AND, [
    { OR: [{ classId: "class-ix", OR: [{ sectionId: "section-b" }, { sectionId: null }] }] },
    { OR: [
      { title: { contains: "physics", mode: "insensitive" } },
      { description: { contains: "physics", mode: "insensitive" } },
      { class: { name: { contains: "physics", mode: "insensitive" } } },
      { section: { name: { contains: "physics", mode: "insensitive" } } },
    ] },
  ]);
});

test("a teacher without assignments sees no homework even when searching", () => {
  const where = homeworkListWhere({ schoolId: "school", search: "physics", teacherScope: [] });
  assert.deepEqual((where.AND as object[])[0], { id: { in: [] } });
});
