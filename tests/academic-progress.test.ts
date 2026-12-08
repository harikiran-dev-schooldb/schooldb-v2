import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAcademicProgress, type ProgressResult } from "../src/features/exams/academic-progress.ts";

const exams = [
  { id: "a", startDate: "2026-06-01", endDate: "2026-06-02" },
  { id: "b", startDate: "2026-08-01", endDate: "2026-08-02" },
  { id: "c", startDate: "2026-09-01", endDate: "2026-09-02" },
];
function mark(examId: string, marksObtained: number | null, maxMarks: number, status: ProgressResult["status"] = "PASS", assessmentType: ProgressResult["assessmentType"] = "MARKS"): ProgressResult {
  return { examId, examName: examId, marksObtained, maxMarks, status, assessmentType };
}
function progress(results: ProgressResult[], dates = exams) {
  return buildAcademicProgress([{ id: "math", name: "Math", results }], dates)[0];
}
test("normalizes different exam maximums and orders by assessment date", () => {
  const row = progress([mark("b", 40, 50), mark("a", 60, 100)]);
  assert.equal(row.delta, 20);
  assert.equal(row.trend, "IMPROVING");
});
test("decline and a recent failed assessment are actionable observations", () => {
  const row = progress([mark("a", 80, 100), mark("b", 30, 50, "FAIL")]);
  assert.equal(row.delta, -20);
  assert.equal(row.trend, "DECLINING");
  assert.equal(row.needsReview, true);
});
test("absent, pending, exempted and grade-only results do not become zero scores", () => {
  const row = progress([mark("a", 80, 100), mark("b", null, 100, "ABSENT"), mark("c", null, 100, "PENDING"), mark("c", null, 100, "EXEMPTED"), mark("c", null, 0, "PASS", "GRADE")]);
  assert.equal(row.points.length, 1);
  assert.equal(row.delta, null);
  assert.equal(row.trend, "INSUFFICIENT");
  assert.equal(row.pending, 1);
  assert.equal(row.absentLatest, false); // a later completed grade-only assessment exists
});
test("latest missed assessment triggers follow-up without inventing a score", () => {
  const row = progress([mark("a", 80, 100), mark("b", null, 100, "ABSENT")]);
  assert.equal(row.absentLatest, true);
  assert.equal(row.needsReview, true);
  assert.equal(row.latest?.percentage, 80);
});
test("same-day assessments form one point, not a fabricated chronological trend", () => {
  const row = progress([mark("a", 30, 50), mark("b", 100, 100)], [exams[0], { ...exams[1], endDate: exams[0].endDate }]);
  assert.equal(row.points.length, 1);
  assert.equal(row.latest?.percentage, 80);
  assert.equal(row.delta, null);
});
test("invalid and unknown scores are excluded, and valid zero is retained", () => {
  const row = progress([mark("a", 0, 50, "FAIL"), mark("b", 60, 50), mark("c", 10, 0), mark("unknown", 90, 100)]);
  assert.equal(row.points.length, 1);
  assert.equal(row.latest?.percentage, 0);
});

test("undated exams are excluded and a known start or end date is retained", () => {
  const [row] = buildAcademicProgress([{ id: "math", name: "Math", results: [mark("a", 90, 100), mark("b", 60, 100), mark("c", 80, 100)] }], [
    { id: "a", startDate: null, endDate: null },
    { id: "b", startDate: "2026-08-01", endDate: null },
    { id: "c", startDate: null, endDate: "2026-09-02" },
  ]);
  assert.deepEqual(row.points.map(point => point.date), ["2026-08-01", "2026-09-02"]);
  assert.equal(row.delta, 20);
});
