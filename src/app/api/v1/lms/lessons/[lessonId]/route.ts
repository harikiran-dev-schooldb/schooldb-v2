import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { updateLmsLessonSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ lessonId: string }> };

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { lessonId } = await context.params;
    const body = await validateBody(req, updateLmsLessonSchema);
    const updated = await lmsService.updateLesson(tenant.schoolId, lessonId, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_LESSON",
      entityId: updated.id,
      summary: `Updated lesson "${updated.title}".`,
    });
    return ApiResponse.success(updated, "Lesson updated.");
  });
}

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { lessonId } = await context.params;
    const deleted = await lmsService.deleteLesson(tenant.schoolId, lessonId);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_LESSON",
      entityId: lessonId,
      summary: `Deleted LMS lesson (${lessonId}).`,
    });
    return ApiResponse.success(deleted, "Lesson deleted.");
  });
}
