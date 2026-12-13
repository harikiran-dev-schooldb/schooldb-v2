import { test } from "node:test";
import assert from "node:assert/strict";
import { customScheduleError, isCalendarDate, isPositiveMoney } from "../src/features/fees/custom-schedule-validation.ts";

const row = { name: "Term 1", amount: 100.25, dueDate: "2026-07-01", sequence: 1, periodStart: "2026-06-12", periodEnd: "2026-07-01" };
const year = { startDate: new Date("2026-06-12"), endDate: new Date("2027-04-30") };
test("atomic schedule validation rejects partial and invalid schedules", () => {
  assert.equal(customScheduleError([row], 100.25, year), null);
  assert.ok(customScheduleError([], 100.25, year));
  assert.ok(customScheduleError([row, row], 200.5, year));
  assert.ok(customScheduleError([row], 100, year));
  assert.ok(customScheduleError([{ ...row, dueDate: "2026-05-01" }], 100.25, year));
  assert.ok(customScheduleError([{ ...row, periodEnd: "2026-06-01" }], 100.25, year));
  assert.ok(customScheduleError([{ ...row, periodEnd: undefined }], 100.25, year));
});
test("calendar dates and money are validated without silent rollover or rounding", () => {
  assert.equal(isCalendarDate("2026-02-29"), false);
  assert.equal(isCalendarDate("2028-02-29"), true);
  assert.equal(isPositiveMoney(0.001), false);
  assert.equal(isPositiveMoney(Infinity), false);
  assert.equal(isPositiveMoney(100.25), true);
});
