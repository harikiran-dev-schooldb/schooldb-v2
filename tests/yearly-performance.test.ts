import assert from "node:assert/strict";
import test from "node:test";

import { annualGrade, annualScore } from "../src/features/exams/yearly-performance.ts";

test("annual academic grades use stable percentage bands", () => {
  assert.equal(annualGrade(94.5), "A+");
  assert.equal(annualGrade(80), "A");
  assert.equal(annualGrade(79.99), "B+");
  assert.equal(annualGrade(40), "D");
  assert.equal(annualGrade(39.99), "E");
});

test("annual academic grades do not invent a grade without numeric marks", () => {
  assert.equal(annualGrade(null), "—");
});

test("annual academic grades accept a school grading policy", () => {
  const bands = [
    { label: "O", minimumPercentage: 85 },
    { label: "S", minimumPercentage: 50 },
    { label: "N", minimumPercentage: 0 },
  ];
  assert.equal(annualGrade(88, bands), "O");
  assert.equal(annualGrade(67, bands), "S");
  assert.equal(annualGrade(20, bands), "N");
});

test("annual scores explain weighted theory and practical contributions", () => {
  const assessments = [
    { id: "theory", earned: 64, maximum: 80, weight: 70 },
    { id: "practical", earned: 18, maximum: 20, weight: 30 },
    { id: "practice", earned: 0, maximum: 20, weight: 0 },
  ];
  const weighted = annualScore(assessments, "WEIGHTED_EXAMS");
  assert.equal(weighted.percentage, 83);
  assert.deepEqual(weighted.contributions.get("theory"), { share: 70, points: 56 });
  assert.deepEqual(weighted.contributions.get("practical"), { share: 30, points: 27 });
  assert.equal(weighted.contributions.has("practice"), false);

  const raw = annualScore(assessments, "TOTAL_MARKS");
  assert.equal(raw.percentage, 68.33);
  assert.equal(raw.contributions.has("practice"), true);
});

test("annual scoring falls back to raw marks for all-zero weights and leaves an empty report unscored", () => {
  const raw = annualScore([{ id: "theory", earned: 30, maximum: 50, weight: 0 }], "WEIGHTED_EXAMS");
  assert.equal(raw.method, "TOTAL_MARKS");
  assert.equal(raw.percentage, 60);
  assert.equal(annualScore([], "WEIGHTED_EXAMS").percentage, null);
});
