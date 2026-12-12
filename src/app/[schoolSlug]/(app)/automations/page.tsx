import { AutomationCenter } from "@/features/automation/AutomationCenter";
import { requireAutomationAccess } from "@/features/automation/access";
import { prisma } from "@/lib/prisma";

export default async function AutomationsPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireAutomationAccess(false,schoolSlug);
  const [rules, runs, pendingApproval] = await Promise.all([
    prisma.automationRule.findMany({ where: { schoolId: actor.schoolId }, orderBy: [{ enabled: "desc" }, { createdAt: "desc" }] }),
    prisma.automationRun.findMany({ where: { schoolId: actor.schoolId }, include: { rule: { select: { name: true } } }, orderBy: { startedAt: "desc" }, take: 50 }),
    prisma.automationAction.count({ where: { schoolId: actor.schoolId, status: "PENDING_APPROVAL" } }),
  ]);
  return <AutomationCenter initialRules={rules.map((rule) => ({ ...rule, lastEvaluatedAt: rule.lastEvaluatedAt?.toISOString() ?? null, createdAt: rule.createdAt.toISOString(), updatedAt: rule.updatedAt.toISOString() }))} initialRuns={runs.map((run) => ({ ...run, startedAt: run.startedAt.toISOString(), completedAt: run.completedAt?.toISOString() ?? null }))} initialPendingApproval={pendingApproval} />;
}
