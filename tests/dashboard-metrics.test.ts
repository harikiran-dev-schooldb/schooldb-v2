import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTopAndLowestClasses,
  computeUnmarkedSections,
  sectionKey,
  shiftIsoDate,
  sliceTrendWindow,
} from "../src/features/dashboard/dashboard-metrics.core.ts";

test("shiftIsoDate moves dates cleanly across month and year boundaries", () => {
  assert.equal(shiftIsoDate("2026-12-27", -29), "2026-11-28");
  assert.equal(shiftIsoDate("2027-01-02", -6), "2026-12-27");
  assert.equal(shiftIsoDate("2026-03-01", -1), "2026-02-28");
});

test("buildTopAndLowestClasses avoids duplicates for small schools and sorts ties by name", () => {
  const twoClasses = buildTopAndLowestClasses([
    { classId: "c1", className: "Class 1", totalStudents: 20, present: 18, attendancePercentage: 90 },
    { classId: "c2", className: "Class 2", totalStudents: 20, present: 15, attendancePercentage: 75 },
    { classId: "c0", className: "Empty", totalStudents: 0, present: 0, attendancePercentage: 0 },
  ]);
  assert.deepEqual(
    twoClasses.topClasses.map((c) => c.classId),
    ["c1", "c2"],
  );
  assert.deepEqual(twoClasses.lowestClasses, []);

  const sixClasses = buildTopAndLowestClasses([
    { classId: "c1", className: "Class 1", totalStudents: 30, present: 29, attendancePercentage: 96.7 },
    { classId: "c2", className: "Class 2", totalStudents: 30, present: 28, attendancePercentage: 93.3 },
    { classId: "c3", className: "Class 3", totalStudents: 30, present: 27, attendancePercentage: 90 },
    { classId: "c4", className: "Class 4", totalStudents: 30, present: 24, attendancePercentage: 80 },
    { classId: "c5", className: "Class 5", totalStudents: 30, present: 21, attendancePercentage: 70 },
    { classId: "c6", className: "Class 6", totalStudents: 30, present: 21, attendancePercentage: 70 },
  ]);
  assert.deepEqual(
    sixClasses.topClasses.map((c) => c.classId),
    ["c1", "c2", "c3"],
  );
  assert.deepEqual(
    sixClasses.lowestClasses.map((c) => c.classId),
    ["c5", "c6", "c4"],
  );
});

test("computeUnmarkedSections excludes marked pairs and empty sections while preserving full count", () => {
  const active = [
    { classId: "c1", className: "Class 1", sectionId: "sA", sectionName: "A", studentCount: 25 },
    { classId: "c1", className: "Class 1", sectionId: "sB", sectionName: "B", studentCount: 22 },
    { classId: "c2", className: "Class 2", sectionId: "sA", sectionName: "A", studentCount: 0 },
    { classId: "c3", className: "Class 3", sectionId: "sA", sectionName: "A", studentCount: 28 },
    { classId: "c4", className: "Class 4", sectionId: "sA", sectionName: "A", studentCount: 24 },
  ];
  const marked = new Set([sectionKey("c1", "sA")]);
  const result = computeUnmarkedSections(active, marked, 2);
  assert.equal(result.count, 3);
  assert.deepEqual(
    result.items.map((item) => sectionKey(item.classId, item.sectionId)),
    ["c1:sB", "c3:sA"],
  );
});

test("sliceTrendWindow returns only points inside the requested calendar window", () => {
  const points = [
    { date: "2026-12-10", value: 1 },
    { date: "2026-12-20", value: 2 },
    { date: "2026-12-21", value: 3 },
    { date: "2026-12-25", value: 4 },
    { date: "2026-12-27", value: 5 },
    { date: "2026-12-28", value: 6 },
  ];
  assert.deepEqual(
    sliceTrendWindow(points, "2026-12-27", 7).map((p) => p.date),
    ["2026-12-21", "2026-12-25", "2026-12-27"],
  );
  assert.deepEqual(
    sliceTrendWindow(points, "2026-12-27", 30).map((p) => p.date),
    ["2026-12-10", "2026-12-20", "2026-12-21", "2026-12-25", "2026-12-27"],
  );
});
