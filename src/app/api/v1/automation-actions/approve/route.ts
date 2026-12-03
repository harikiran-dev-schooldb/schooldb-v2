import { processAutomationActions } from "@/features/automation/service";
import { requireRole } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const runs = await prisma.automationAction.findMany({ where: { schoolId: actor.schoolId, status: "PENDING_APPROVAL" }, distinct: ["runId"], select: { runId: true } });
    await prisma.automationAction.updateMany({ where: { schoolId: actor.schoolId, status: "PENDING_APPROVAL" }, data: { status: "QUEUED", nextAttemptAt: new Date() } });
    for (const run of runs) await processAutomationActions(run.runId);
    await recordAuditLog({ actor, module: "COMMUNICATION", action: "SEND", entityType: "AUTOMATION_ACTION", entityId: actor.schoolId, summary: `Approved ${runs.length} automation run(s) for delivery.` });
    return ApiResponse.success({ approvedRuns: runs.length }, "Pending automation actions approved.");
  });
}
