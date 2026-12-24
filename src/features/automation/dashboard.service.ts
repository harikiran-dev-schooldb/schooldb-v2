import { findAutomationCenterData } from "./repository";

export async function getAutomationCenterPageData(schoolId: string) {
  const [rules, runs, pendingApproval, pendingByRule] =
    await findAutomationCenterData(schoolId);

  return {
    initialRules: rules.map((rule) => ({
      ...rule,
      lastEvaluatedAt: rule.lastEvaluatedAt?.toISOString() ?? null,
      createdAt: rule.createdAt.toISOString(),
      updatedAt: rule.updatedAt.toISOString(),
    })),
    initialRuns: runs.map((run) => ({
      ...run,
      startedAt: run.startedAt.toISOString(),
      completedAt: run.completedAt?.toISOString() ?? null,
    })),
    initialPendingApproval: pendingApproval,
    initialPendingByRule: Object.fromEntries(
      pendingByRule.map((row) => [row.ruleId, row._count]),
    ),
  };
}
