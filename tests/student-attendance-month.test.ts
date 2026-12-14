import assert from "node:assert/strict";
import { test } from "node:test";
import { attendanceMonthBounds, attendanceMonthCells, boundedAttendanceMonth, currentAttendanceMonth, primaryAttendanceStatus, selectedAttendanceDate } from "../src/features/attendance/services/student-attendance-month.ts";

test("month queries use exclusive UTC date boundaries, including year rollover", () => {
  const { from, to } = attendanceMonthBounds("2026-12");
  assert.equal(from.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(to.toISOString(), "2027-01-01T00:00:00.000Z");
  assert.throws(() => attendanceMonthBounds("2026-13"));
});
test("default month is India-local, and invalid or out-of-year values are bounded", () => {
  const start = new Date("2026-04-01T00:00:00Z");
  const end = new Date("2027-03-31T00:00:00Z");
  const now = new Date("2026-11-30T19:00:00Z");
  assert.equal(currentAttendanceMonth(now), "2026-12");
  assert.equal(boundedAttendanceMonth(undefined, start, end, now), "2026-12");
  assert.equal(boundedAttendanceMonth(["2026-05"], start, end, now), "2026-12");
  assert.equal(boundedAttendanceMonth("2026-01", start, end, now), "2026-04");
  assert.equal(boundedAttendanceMonth("2027-12", start, end, now), "2027-03");
});
test("calendar aligns Sunday-first and includes leap day", () => {
  const days = attendanceMonthCells("2024-02");
  assert.equal(days.length % 7, 0);
  assert.deepEqual(days.slice(0, 4), [null, null, null, null]);
  assert.equal(days.filter(Boolean).length, 29);
  assert.equal(days.filter(Boolean).at(-1), "2024-02-29");
});
test("missing dates remain neutral and mixed sessions prioritize exceptions", () => {
  assert.equal(primaryAttendanceStatus([]), null);
  assert.equal(primaryAttendanceStatus(["PRESENT"]), "PRESENT");
  assert.equal(primaryAttendanceStatus(["PRESENT", "LEAVE"]), "LEAVE");
  assert.equal(primaryAttendanceStatus(["LEAVE", "LATE"]), "LATE");
  assert.equal(primaryAttendanceStatus(["PRESENT", "LATE", "ABSENT"]), "ABSENT");
});

test("selected day follows the visible month without treating missing records as absences", () => {
  assert.equal(selectedAttendanceDate("2026-12", "2026-11-30", ["2026-11-30", "2026-12-04", "2026-12-08"], "2026-12-14"), "2026-12-08");
  assert.equal(selectedAttendanceDate("2026-12", "2026-12-02", [], "2026-12-14"), "2026-12-02");
  assert.equal(selectedAttendanceDate("2026-12", "2026-12-99", [], "2026-12-14"), "2026-12-14");
  assert.equal(selectedAttendanceDate("2026-11", null, [], "2026-12-14"), "2026-11-01");
});
