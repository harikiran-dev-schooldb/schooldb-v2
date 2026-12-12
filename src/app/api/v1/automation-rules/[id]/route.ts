import { automationRuleSchema } from "@/features/automation/service";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireAutomationAccess(true);
    const { id } = await params;
    const input = automationRuleSchema.partial().parse(await request.json());
    // Editing a reviewed template/trigger while queued work exists would invalidate approval.
    const onlyEnable=Object.keys(input).every(key=>key==="enabled");
    const result = await prisma.automationRule.updateMany({ where: { id, schoolId: actor.schoolId, ...(onlyEnable?{}:{actions:{none:{status:{in:["PENDING_APPROVAL","QUEUED","FAILED"]}}}}) }, data: input });
    if (!result.count) throw new ApiError(409, "Rule not found or has outstanding delivery history. Disable it and create a new rule to change its configuration.");
    await recordAuditLog({ actor, module: "COMMUNICATION", action: "UPDATE", entityType: "AUTOMATION_RULE", entityId: id, summary: "Updated an automation rule." });
    return ApiResponse.success(await prisma.automationRule.findUniqueOrThrow({ where: { id } }), "Automation rule updated.");
  });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireAutomationAccess(true);
    const { id } = await params;
    const rule = await prisma.automationRule.findFirst({ where: { id, schoolId: actor.schoolId }, select: { name: true } });
    const result = await prisma.automationRule.deleteMany({ where: { id, schoolId: actor.schoolId, runs:{none:{}}, actions:{none:{}} } });
    if (!result.count) throw new ApiError(rule ? 409 : 404, rule ? "Disable used rules to preserve execution and delivery history." : "Automation rule not found.");
    await recordAuditLog({ actor, module: "COMMUNICATION", action: "DELETE", entityType: "AUTOMATION_RULE", entityId: id, summary: `Deleted automation rule “${rule?.name ?? "Unknown"}”.` });
    return ApiResponse.success(null, "Automation rule deleted.");
  });
}
