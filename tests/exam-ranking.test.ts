import assert from "node:assert/strict";
import test from "node:test";
import { rankPassingStudents } from "../src/features/exams/exam-ranking.ts";

function student(studentId: string, percentage: number, status: "PASS" | "FAIL" | "PENDING" = "PASS", classId = "A", totalMaxMarks = 100) {
  return { studentId, fullName: studentId, status, percentage, totalObtained: percentage * totalMaxMarks / 100, totalMaxMarks, classId };
}

test("failed and pending high scorers do not receive ranks or displace passing students", () => {
  const input = [student("failed", 99, "FAIL"), student("pending", 98, "PENDING"), student("first", 90), student("second", 80), student("absent", 75, "FAIL")];
  assert.deepEqual(rankPassingStudents(input).map(({ studentId, rank }) => [studentId, rank]), [["first", 1], ["second", 2]]);
  assert.equal(input[0].studentId, "failed");
});

test("competition ties use percentage and total marks, with ranks restarting per class", () => {
  const input = [student("a", 90), student("b", 80), student("c", 80), student("d", 70), student("e", 60, "PASS", "B")];
  assert.deepEqual(rankPassingStudents(input, (s) => s.classId).map(({ studentId, rank }) => [studentId, rank]), [["a", 1], ["b", 2], ["c", 2], ["d", 4], ["e", 1]]);
  assert.equal(rankPassingStudents(input.filter(s => s.studentId === "d"))[0].rank, 1);
});

test("no ranks for all failed, all pending or grade-only and fully exempted results", () => {
  assert.deepEqual(rankPassingStudents([student("fail", 90, "FAIL"), student("pending", 0, "PENDING"), student("no-scored-subjects", 0, "PASS", "A", 0)]), []);
});

test("equal percentages with different total marks retain the existing marks tie-break", () => {
  assert.deepEqual(rankPassingStudents([student("a", 80), student("b", 80, "PASS", "A", 200)]).map(({ studentId, rank }) => [studentId, rank]), [["b", 1], ["a", 2]]);
});
