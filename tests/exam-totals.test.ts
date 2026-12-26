import assert from "node:assert/strict";
import test from "node:test";

import { summarizeExamSubjectTotals } from "../src/features/exams/exam-totals.ts";

test("absent subject counts as 0 toward total marks across all result views", () => {
  const subjects = [
    { assessmentType: "MARKS", status: "PASS", maxMarks: 100, marksObtained: 54 },
    { assessmentType: "MARKS", status: "PASS", maxMarks: 100, marksObtained: 50 },
    { assessmentType: "MARKS", status: "PASS", maxMarks: 140, marksObtained: 50 },
    { assessmentType: "MARKS", status: "ABSENT", maxMarks: 20, marksObtained: null },
  ];

  const summary = summarizeExamSubjectTotals(subjects);
  assert.equal(summary.totalObtained, 154);
  assert.equal(summary.totalMaxMarks, 360);
  assert.equal(summary.percentage, 42.78);
  assert.equal(summary.absentSubjects, 1);
  assert.equal(summary.gradedSubjects, 4);
});

test("exempted and grade-only subjects are excluded from numeric mark denominator", () => {
  const summary = summarizeExamSubjectTotals([
    { assessmentType: "MARKS", status: "PASS", maxMarks: 100, marksObtained: 80 },
    { assessmentType: "MARKS", status: "EXEMPTED", maxMarks: 50, marksObtained: null },
    { assessmentType: "GRADE", status: "PASS", maxMarks: 0, marksObtained: null },
  ]);

  assert.equal(summary.totalObtained, 80);
  assert.equal(summary.totalMaxMarks, 100);
  assert.equal(summary.percentage, 80);
  assert.equal(summary.exemptedSubjects, 1);
  assert.equal(summary.gradedSubjects, 1);
});

test("pending subjects respect includePendingInMaxMarks flag", () => {
  const subjects = [
    { assessmentType: "MARKS", status: "PASS", maxMarks: 50, marksObtained: 40 },
    { assessmentType: "MARKS", status: "PENDING", maxMarks: 50, marksObtained: null },
  ];

  const classTableTotals = summarizeExamSubjectTotals(subjects, {
    includePendingInMaxMarks: true,
  });
  assert.equal(classTableTotals.totalMaxMarks, 100);
  assert.equal(classTableTotals.percentage, 40);
  assert.equal(classTableTotals.pendingSubjects, 1);

  const toppersTotals = summarizeExamSubjectTotals(subjects, {
    includePendingInMaxMarks: false,
  });
  assert.equal(toppersTotals.totalMaxMarks, 50);
  assert.equal(toppersTotals.pendingSubjects, 1);
});
