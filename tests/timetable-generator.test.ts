import assert from "node:assert/strict";
import { test } from "node:test";
import { planTimetable, type Occupied } from "../src/features/timetable/generator/engine.ts";

const allocations = [
  { id: "math", teacherId: "teacher1", classId: "class", sectionId: "a", subjectId: "math" },
  { id: "english", teacherId: "teacher2", classId: "class", sectionId: "a", subjectId: "english" },
];
const periods = [{ id: "p1", startTime: "09:00", endTime: "09:45" }, { id: "p2", startTime: "09:45", endTime: "10:30" }, { id: "overlap", startTime: "09:15", endTime: "10:00" }];
const base = { allocations, periods, days: ["MONDAY", "TUESDAY"] as const, periodIds: ["p1", "p2"], teacherDailyMax: 2, targets: [{ allocationId: "math", weekly: 2 }, { allocationId: "english", weekly: 2 }] };
function run(existing: Occupied[] = [], overrides: Partial<Parameters<typeof planTimetable>[0]> = {}) {
  return planTimetable({ ...base, days: [...base.days], existing, ...overrides });
}
test("fills class slots without duplication and spreads subjects", () => {
  const result = run();
  assert.equal(result.entries.length, 4);
  assert.equal(new Set(result.entries.map(e => e.day + e.periodId)).size, 4);
  assert.equal(new Set(result.entries.filter(e => e.allocationId === "math").map(e => e.day)).size, 2);
  assert.deepEqual(result, run());
});
test("preserves existing entries and counts active lessons towards the weekly target", () => {
  const entry: Occupied = { allocationId: "math", day: "MONDAY", periodId: "p1", teacherId: "teacher1", classId: "class", sectionId: "a", subjectId: "math", active: true };
  const result = run([entry]);
  assert.equal(result.entries.length, 3);
  assert.equal(result.targets[0].existing, 1);
  assert.ok(!result.entries.some(e => e.day === "MONDAY" && e.periodId === "p1"));
});
test("teacher clashes across sections, including overlapping periods, are blocked", () => {
  const entry: Occupied = { allocationId: "other", day: "MONDAY", periodId: "overlap", teacherId: "teacher1", classId: "other", sectionId: "b", subjectId: "math", active: false };
  const result = run([entry]);
  assert.ok(!result.entries.some(e => e.allocationId === "math" && e.day === "MONDAY"));
});
test("daily load limits and unmet targets are explicit", () => {
  const result = run([], { teacherDailyMax: 1, targets: [{ allocationId: "math", weekly: 4 }] });
  assert.equal(result.entries.length, 2);
  assert.equal(result.targets[0].remaining, 2);
});
test("invalid inputs are rejected", () => {
  assert.throws(() => run([], { targets: [{ allocationId: "missing", weekly: 2 }] }));
  assert.throws(() => run([], { periodIds: ["missing"] }));
});
