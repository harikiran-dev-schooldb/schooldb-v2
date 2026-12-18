import assert from "node:assert/strict";
import test from "node:test";

import { indiaDateRange } from "../src/features/fees/services/fee-date-range.ts";

test("fee date boundaries follow the India calendar across UTC midnight", () => {
  const range = indiaDateRange(new Date("2026-12-18T19:00:00.000Z"));
  assert.equal(range.dateUtc.toISOString(), "2026-12-19T00:00:00.000Z");
  assert.equal(range.todayStart.toISOString(), "2026-12-18T18:30:00.000Z");
  assert.equal(range.tomorrowStart.toISOString(), "2026-12-19T18:30:00.000Z");
  assert.equal(range.monthStart.toISOString(), "2026-11-30T18:30:00.000Z");
});

test("previous month boundary stays correct at a year change", () => {
  const range = indiaDateRange(new Date("2026-12-31T19:00:00.000Z"));
  assert.equal(range.monthStart.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(range.previousMonthStart.toISOString(), "2026-11-30T18:30:00.000Z");
});
