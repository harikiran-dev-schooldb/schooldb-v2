import assert from "node:assert/strict";
import test from "node:test";
import { academicYearSchema } from "../src/features/academic-years/schemas/academic-year.schema.ts";
import { customInstallmentSchema, customInstallmentsSchema } from "../src/features/fees/schemas/custom-installment.schema.ts";
test("academic dates reject overflow and backwards years", () => {
  const input = { name: "2026-27", startDate: "2026-06-01", endDate: "2027-05-31", attendanceMode: "ONCE_DAILY" };
  assert.equal(academicYearSchema.safeParse(input).success, true);
  assert.equal(academicYearSchema.safeParse({ ...input, startDate: "2026-02-30" }).success, false);
  assert.equal(academicYearSchema.safeParse({ ...input, endDate: "2026-01-01" }).success, false);
});
test("legacy custom installment API rejects impossible dates, fractional paise and oversized schedules", () => {
  const row = { name: "Term 1", amount: 100, sequence: 1, dueDate: "2026-07-01" };
  assert.equal(customInstallmentSchema.safeParse(row).success, true);
  assert.equal(customInstallmentSchema.safeParse({ ...row, amount: 1.001 }).success, false);
  assert.equal(customInstallmentSchema.safeParse({ ...row, dueDate: "2026-02-30" }).success, false);
  assert.equal(customInstallmentsSchema.safeParse({ installments: Array(121).fill(row) }).success, false);
});
