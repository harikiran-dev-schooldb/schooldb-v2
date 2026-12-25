import assert from "node:assert/strict";
import test from "node:test";
import {
  deterministicShuffle,
  getShuffledOptions,
  gradeQuizSubmission,
} from "../src/features/lms/lib/quiz-integrity.ts";

test("deterministicShuffle is stable for the same seed and maps option indices back accurately", () => {
  const items = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"];
  const runA = deterministicShuffle(items, "student-1:quiz-1:1:q");
  const runB = deterministicShuffle(items, "student-1:quiz-1:1:q");
  const runOther = deterministicShuffle(items, "student-2:quiz-1:1:q");

  assert.deepEqual(runA, runB);
  assert.notDeepEqual(runA, runOther);

  const rawOptions = ["Alpha", "Beta", "Gamma", "Delta"];
  const shuffled = getShuffledOptions(rawOptions, "student-1:quiz-1:1:o:q1", true);
  assert.equal(shuffled.options.length, rawOptions.length);
  shuffled.options.forEach((opt, displayedIdx) => {
    const originalIdx = shuffled.toOriginalIndex[displayedIdx];
    assert.equal(rawOptions[originalIdx], opt);
  });
});

test("gradeQuizSubmission applies negative marking only to wrong answers and floors at zero", () => {
  const questions = [
    { id: "q1", prompt: "2+2?", options: ["3", "4"], correctOptionIndex: 1, marks: 4, explanation: "Basic math" },
    { id: "q2", prompt: "3+3?", options: ["5", "6"], correctOptionIndex: 1, marks: 4, explanation: "Basic math" },
    { id: "q3", prompt: "4+4?", options: ["7", "8"], correctOptionIndex: 1, marks: 4, explanation: "Basic math" },
  ];

  // 1 right (+4), 1 wrong (-1), 1 unanswered (0) => 3/12 = 25%
  const result = gradeQuizSubmission({
    questions,
    answers: { q1: 1, q2: 0 },
    negativeMarksPerWrong: 1,
    passingScorePercent: 40,
    showAnswersAfterSubmit: true,
  });

  assert.equal(result.score, 3);
  assert.equal(result.maxScore, 12);
  assert.equal(result.percentage, 25);
  assert.equal(result.passed, false);
  assert.equal(result.review[0]?.correctOptionIndex, 1);
  assert.equal(result.review[1]?.marksEarned, -1);
  assert.equal(result.review[2]?.marksEarned, 0);

  // All wrong with penalty larger than marks floors at 0
  const floored = gradeQuizSubmission({
    questions,
    answers: { q1: 0, q2: 0, q3: 0 },
    negativeMarksPerWrong: 2,
    passingScorePercent: 40,
    showAnswersAfterSubmit: false,
  });
  assert.equal(floored.score, 0);
  assert.equal(floored.review[0]?.correctOptionIndex, null);
  assert.equal(floored.review[0]?.explanation, null);
});
