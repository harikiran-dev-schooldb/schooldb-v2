import { AutomationCenter } from "@/features/automation/AutomationCenter";
import { requireAutomationAccess } from "@/features/automation/access";
import { prisma } from "@/lib/prisma";

export default async function AutomationsPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireAutomationAccess(false,schoolSlug);
  const [rules, runs, pendingApproval, pendingByRule] = await Promise.all([
    prisma.automationRule.findMany({ where: { schoolId: actor.schoolId }, orderBy: [{ enabled: "desc" }, { createdAt: "desc" }] }),
    prisma.automationRun.findMany({ where: { schoolId: actor.schoolId }, include: { rule: { select: { name: true } } }, orderBy: { startedAt: "desc" }, take: 50 }),
    prisma.automationAction.count({ where: { schoolId: actor.schoolId, status: "PENDING_APPROVAL" } }),
    prisma.automationAction.groupBy({by:["ruleId"],where:{schoolId:actor.schoolId,status:"PENDING_APPROVAL"},_count:true}),
  ]);
  return <AutomationCenter initialRules={rules.map((rule) => ({ ...rule, lastEvaluatedAt: rule.lastEvaluatedAt?.toISOString() ?? null, createdAt: rule.createdAt.toISOString(), updatedAt: rule.updatedAt.toISOString() }))} initialRuns={runs.map((run) => ({ ...run, startedAt: run.startedAt.toISOString(), completedAt: run.completedAt?.toISOString() ?? null }))} initialPendingApproval={pendingApproval} initialPaused={actor.school.automationPaused} initialPendingByRule={Object.fromEntries(pendingByRule.map(r=>[r.ruleId,r._count]))} />;
}
