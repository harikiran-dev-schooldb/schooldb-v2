export type YearlyResultStatus =
  | "PASS"
  | "FAIL"
  | "PENDING"
  | "ABSENT"
  | "EXEMPTED";

export type GradeBand = { label: string; minimumPercentage: number };

export const DEFAULT_GRADE_BANDS: GradeBand[] = [
  { label: "A+", minimumPercentage: 90 },
  { label: "A", minimumPercentage: 80 },
  { label: "B+", minimumPercentage: 70 },
  { label: "B", minimumPercentage: 60 },
  { label: "C", minimumPercentage: 50 },
  { label: "D", minimumPercentage: 40 },
  { label: "E", minimumPercentage: 0 },
];

export function annualGrade(
  percentage: number | null,
  bands: readonly GradeBand[] = DEFAULT_GRADE_BANDS,
) {
  if (percentage === null) return "—";
  return [...bands]
    .sort((a, b) => b.minimumPercentage - a.minimumPercentage)
    .find((band) => percentage >= band.minimumPercentage)?.label ?? "—";
}

export function annualScore(
  assessments: readonly { id: string; earned: number; maximum: number; weight: number; reportedPercentage?: number | null }[],
  method: "WEIGHTED_EXAMS" | "TOTAL_MARKS",
) {
  const scored = assessments.filter((assessment) => assessment.maximum > 0);
  const weighted = scored.filter((assessment) => assessment.weight > 0);
  const useWeights = method === "WEIGHTED_EXAMS" && weighted.length > 0;
  const included = useWeights ? weighted : scored;
  const denominator = included.reduce((sum, assessment) =>
    sum + (useWeights ? assessment.weight : assessment.maximum), 0);
  let percentage = 0;
  const contributions = new Map<string, { share: number; points: number }>();
  for (const assessment of included) {
    const share = ((useWeights ? assessment.weight : assessment.maximum) / denominator) * 100;
    const fraction = useWeights && assessment.reportedPercentage != null
      ? assessment.reportedPercentage / 100
      : assessment.earned / assessment.maximum;
    const points = share * fraction;
    percentage += points;
    contributions.set(assessment.id, { share, points });
  }
  return {
    method: useWeights ? "WEIGHTED_EXAMS" as const : "TOTAL_MARKS" as const,
    percentage: denominator > 0 ? Number(percentage.toFixed(2)) : null,
    contributions,
  };
}
