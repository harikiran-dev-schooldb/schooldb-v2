import { getUnifiedOperations } from "@/features/unified-operations/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403, "Administrator access required.");
    const schoolId = actor.schoolId;
    const schoolSlug = actor.school.slug;
    const allowed = (route: string, module: StaffPermissionModule) =>
      isRouteAllowed(actor.school, route) && isMemberRouteAllowed(actor, route) && hasModuleAccess(actor, module, "VIEW");
    const permissions = {
      workflows: allowed("strategic-workflows", "SUPPORT"),
      leave: allowed("leave-requests", "CALENDAR"),
      admissions: allowed("admissions", "ADMISSIONS") && allowed("admissions/reviews", "ADMISSIONS"),
      automation: allowed("automations", "COMMUNICATION"),
      messages: allowed("messages", "COMMUNICATION"),
    };
    const threadId = new URL(request.url).searchParams.get("threadId");
    if (threadId !== null) {
      if (!permissions.messages) throw new ApiError(403, "Messages are not enabled.");
      if (!threadId || threadId.length > 100) throw new ApiError(400, "Invalid conversation.");
      const thread = await prisma.parentTeacherThread.findFirst({
        where: { id: threadId, schoolId, student: { schoolId } },
        select: { id: true, subject: true, status: true, messages: {
          where: { schoolId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
          select: { id: true, body: true, createdAt: true, senderUserId: true },
        }, parentUserId: true, teacherUserId: true },
      });
      if (!thread) throw new ApiError(404, "Conversation not found.");
      return ApiResponse.success({ schoolSlug, thread: { id: thread.id, subject: thread.subject, status: thread.status,
        messages: thread.messages.reverse().map(m => ({ id: m.id, body: m.body, createdAt: m.createdAt.toISOString(),
          sender: m.senderUserId === thread.parentUserId ? "Parent" : m.senderUserId === thread.teacherUserId ? "Teacher" : "Staff" })) } });
    }
    const now = new Date();
    const activeWorkflow = { schoolId, status: { notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[] } };
    const [workflows, overdue, interventions, leave, admissions, automation, messages, threads] = await Promise.all([
      permissions.workflows ? prisma.strategicWorkflow.count({ where: activeWorkflow }) : null,
      permissions.workflows ? prisma.strategicWorkflow.count({ where: { ...activeWorkflow, dueAt: { lt: now } } }) : null,
      permissions.workflows ? prisma.strategicWorkflow.count({ where: { ...activeWorkflow, type: "EARLY_WARNING" } }) : null,
      permissions.leave ? prisma.leaveRequest.count({ where: { schoolId, status: "PENDING" } }) : null,
      permissions.admissions ? prisma.admissionApplication.count({ where: { schoolId, status: "UNDER_REVIEW" } }) : null,
      permissions.automation ? prisma.automationAction.count({ where: { schoolId, status: "PENDING_APPROVAL" } }) : null,
      permissions.messages ? prisma.parentTeacherThread.count({ where: { schoolId, student: { schoolId }, status: "OPEN" } }) : null,
      permissions.messages ? prisma.parentTeacherThread.findMany({
        where: { schoolId, student: { schoolId } }, orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }], take: 20,
        select: { id: true, subject: true, status: true, lastMessageAt: true },
      }) : [],
    ]);
    const unified = await getUnifiedOperations(actor).catch(()=>null);
    return ApiResponse.success({ schoolSlug, generatedAt: now.toISOString(), permissions, unified,
      counts: { workflows, overdue, interventions, leave, admissions, automation, messages },
      threads: threads.map(t => ({ ...t, lastMessageAt: t.lastMessageAt.toISOString() })),
    });
  });
}
