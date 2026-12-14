import assert from "node:assert/strict";
import { test } from "node:test";
import { newestExamFirst, selectStudentExam, schoolExamToday } from "../src/features/exams/services/student-exam-selection.ts";

const options = [
  { id: "fa1", name: "Formative Assessment 1", firstExamDate: new Date("2026-07-10") },
  { id: "fa2", name: "Formative Assessment 2", firstExamDate: new Date("2026-09-01") },
  { id: "sa1", name: "Summative Assessment 1", firstExamDate: new Date("2026-11-01") },
];

test("newest scheduled assessment is default, with previous assessments selectable", () => {
  assert.deepEqual(newestExamFirst(options).map(exam => exam.id), ["sa1", "fa2", "fa1"]);
  assert.equal(selectStudentExam(options, undefined)?.id, "sa1");
  assert.equal(selectStudentExam(options, "fa1")?.id, "fa1");
  assert.equal(options[0].id, "fa1");
});

test("invalid, unavailable and repeated query parameters cannot select unauthorized exams", () => {
  assert.equal(selectStudentExam(options, "other-school-exam")?.id, "sa1");
  assert.equal(selectStudentExam(options, ["fa1", "fa2"])?.id, "sa1");
  assert.equal(selectStudentExam([], "fa1"), null);
});

test("date comparisons use school-local day for date-only schedules", () => {
  assert.equal(schoolExamToday(new Date("2026-12-13T19:00:00Z")).toISOString(), "2026-12-14T00:00:00.000Z");
});
