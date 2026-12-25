import type { StudentQuizReviewItem } from "../types";

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  const rand = createRng(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getShuffledOptions(
  options: readonly string[],
  seed: string,
  enabled: boolean,
): { options: string[]; toOriginalIndex: number[] } {
  const indices = options.map((_, index) => index);
  const order = enabled ? deterministicShuffle(indices, seed) : indices;
  return {
    options: order.map((originalIdx) => options[originalIdx]),
    toOriginalIndex: order,
  };
}

export type GradableQuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation: string | null;
};

export function gradeQuizSubmission(params: {
  questions: GradableQuizQuestion[];
  answers: Record<string, number>;
  negativeMarksPerWrong: number;
  passingScorePercent: number;
  showAnswersAfterSubmit: boolean;
}): {
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  review: StudentQuizReviewItem[];
} {
  let rawScore = 0;
  let maxScore = 0;
  const penalty = Math.max(0, params.negativeMarksPerWrong);

  const review: StudentQuizReviewItem[] = params.questions.map((question) => {
    maxScore += question.marks;
    const selectedRaw = params.answers[question.id];
    const selected = typeof selectedRaw === "number" ? selectedRaw : null;
    const isCorrect = selected === question.correctOptionIndex;
    const isWrong = selected !== null && !isCorrect;
    const marksEarned = isCorrect ? question.marks : isWrong && penalty > 0 ? -penalty : 0;
    rawScore += marksEarned;

    return {
      questionId: question.id,
      prompt: question.prompt,
      options: question.options,
      selectedOptionIndex: selected,
      correctOptionIndex: params.showAnswersAfterSubmit ? question.correctOptionIndex : null,
      isCorrect,
      marksEarned,
      marksPossible: question.marks,
      explanation: params.showAnswersAfterSubmit ? question.explanation : null,
    };
  });

  const score = Math.max(0, rawScore);
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const passed = percentage >= params.passingScorePercent;

  return { score, maxScore, percentage, passed, review };
}
