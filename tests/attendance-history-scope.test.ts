import assert from "node:assert/strict";
import test from "node:test";

import { teacherAttendanceHistoryScope } from "../src/features/attendance/services/attendance-history-scope.ts";

test("teacher attendance history is limited to own periods and assigned class sections", () => {
  assert.deepEqual(
    teacherAttendanceHistoryScope("teacher-1", [
      { academicYearId: "year-1", classId: "class-1", sectionId: "section-1" },
    ]),
    {
      OR: [
        { sessionType: "PERIOD", teacherId: "teacher-1" },
        {
          academicYearId: "year-1",
          classId: "class-1",
          sectionId: "section-1",
          sessionType: { in: ["DAILY", "MORNING", "AFTERNOON"] },
        },
        {
          academicYearId: "year-1",
          classId: "class-1",
          sectionId: "section-1",
          sessionType: null,
        },
      ],
    },
  );
});

test("teacher without class assignments still sees only own period sessions", () => {
  assert.deepEqual(teacherAttendanceHistoryScope("teacher-1", []), {
    OR: [{ sessionType: "PERIOD", teacherId: "teacher-1" }],
  });
});
