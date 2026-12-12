import { evaluateAutomationRule } from "@/features/automation/service";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireAutomationAccess(true);
    const { id } = await params;
    const rule = await prisma.automationRule.findFirst({ where: { id, schoolId: actor.schoolId }, select: { id: true } });
    if (!rule) throw new ApiError(404, "Automation rule not found.");
    const run = await evaluateAutomationRule(id);
    if (!run) throw new ApiError(409,"Automation disabled, paused or source unavailable.");
    await recordAuditLog({ actor, module: "COMMUNICATION", action: "CREATE", entityType: "AUTOMATION_RUN", entityId: run?.id ?? id, summary: "Manually evaluated an automation rule." });
    return ApiResponse.success(run, "Automation evaluated.");
  });
}
