import { automationRuleSchema } from "@/features/automation/service";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireAutomationAccess();
    const [rules, runs, pendingApproval, pendingByRule] = await Promise.all([
      prisma.automationRule.findMany({ where: { schoolId: actor.schoolId }, orderBy: [{ enabled: "desc" }, { createdAt: "desc" }] }),
      prisma.automationRun.findMany({ where: { schoolId: actor.schoolId }, include: { rule: { select: { name: true } } }, orderBy: { startedAt: "desc" }, take: 50 }),
      prisma.automationAction.count({ where: { schoolId: actor.schoolId, status: "PENDING_APPROVAL" } }),
      prisma.automationAction.groupBy({by:["ruleId"],where:{schoolId:actor.schoolId,status:"PENDING_APPROVAL"},_count:true}),
    ]);
    return ApiResponse.success({ rules, runs, pendingApproval, pendingByRule: Object.fromEntries(pendingByRule.map(r=>[r.ruleId,r._count])), paused:actor.school.automationPaused });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireAutomationAccess(true);
    const input = automationRuleSchema.parse(await request.json());
    const rule = await prisma.automationRule.create({ data: { ...input, enabled:false, requiresApproval:true, schoolId: actor.schoolId, createdByUserId: actor.userId } });
    await recordAuditLog({ actor, module: "COMMUNICATION", action: "CREATE", entityType: "AUTOMATION_RULE", entityId: rule.id, summary: `Created automation rule “${rule.name}”.` });
    return ApiResponse.success(rule, "Automation rule created.", 201);
  });
}
