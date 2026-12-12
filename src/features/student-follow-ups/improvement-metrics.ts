export type ImprovementEvidence = {
  id: string; subject: string; target: number;
  baseline: number | null; reassessment: number | null;
  reassessmentExam: string | null; parentContacted: boolean; status: string;
};

export function comparablePercentage(obtained: number | null, maximum: number | null) {
  if (obtained === null || maximum === null || !Number.isFinite(obtained) ||
      !Number.isFinite(maximum) || maximum <= 0 || obtained < 0 || obtained > maximum) return null;
  return Math.round(obtained * 10000 / maximum) / 100;
}

export function improvementOutcome(plan: ImprovementEvidence) {
  if (plan.baseline === null || plan.reassessment === null) return {change: null, targetMet: null};
  return {change: Math.round((plan.reassessment - plan.baseline) * 100) / 100, targetMet: plan.reassessment >= plan.target};
}

export function summarizeImprovement(plans: readonly ImprovementEvidence[]) {
  const outcomes = plans.map(improvementOutcome);
  return {
    plans: plans.length,
    open: plans.filter(p => p.status !== "COMPLETED").length,
    reassessed: outcomes.filter(p => p.change !== null).length,
    improved: outcomes.filter(p => p.change !== null && p.change > 0).length,
    targetMet: outcomes.filter(p => p.targetMet === true).length,
    parentContacted: plans.filter(p => p.parentContacted).length,
  };
}
