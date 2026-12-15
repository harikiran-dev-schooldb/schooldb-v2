import test from "node:test";
import assert from "node:assert/strict";
import { buildFeePlanYearOptions, buildFeePlanClassOptions, parseAcademicYearOptions } from "../src/features/fees/fee-plan-filter-options.ts";

test("fee plan year filters use the academic-year API label and preserve active selection", () => {
  const years = parseAcademicYearOptions([
    { id: "old", label: "2025-2026", active: false, startDate: "2025-04-01" },
    { id: "current", label: "2026-2027", active: true, startDate: "2026-04-01" },
    { id: "future", label: "2027-2028", active: false },
  ]);
  assert.equal(years.find(year => year.active)?.id, "current");
  assert.deepEqual(buildFeePlanYearOptions([
    { id: "current", name: "old cached label" },
    { id: "historical", name: "2024-2025" },
  ], years), [
    { id: "future", label: "2027-2028" },
    { id: "current", label: "2026-2027" },
    { id: "old", label: "2025-2026" },
    { id: "historical", label: "2024-2025" },
  ]);
});

test("missing or malformed option labels cannot overwrite a valid fee plan year or crash sorting", () => {
  const years = parseAcademicYearOptions([
    { id: "current", name: "not the API label" },
    { id: "empty", label: "" },
    { id: "blank", label: "   " },
    { id: "null", label: null },
    { id: "number", label: 123 },
    { id: "", label: "Invalid id" },
    null,
    { id: "valid", label: "2027-2028", active: false },
  ]);
  assert.deepEqual(buildFeePlanYearOptions([
    { id: "current", name: "2026-2027" },
    null,
    undefined,
    { id: "blank", name: " " },
  ], years), [
    { id: "valid", label: "2027-2028" },
    { id: "current", label: "2026-2027" },
  ]);
  assert.deepEqual(parseAcademicYearOptions(null), []);
  assert.deepEqual(buildFeePlanYearOptions([], []), []);
});

test("class filters deduplicate, ignore incomplete relations and sort naturally", () => {
  assert.deepEqual(buildFeePlanClassOptions([
    { id: "10", name: "Class 10" },
    { id: "2", name: "Class 2" },
    { id: "2", name: "Class 2" },
    { id: "2", name: "" },
    null,
    undefined,
    { id: "", name: "Invalid" },
  ]), [
    { id: "2", label: "Class 2" },
    { id: "10", label: "Class 10" },
  ]);
});
