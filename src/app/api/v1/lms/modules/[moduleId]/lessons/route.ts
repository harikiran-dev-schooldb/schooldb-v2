import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { createLmsLessonSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ moduleId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { moduleId } = await context.params;
    const body = await validateBody(req, createLmsLessonSchema);
    const lesson = await lmsService.createLesson(tenant.schoolId, moduleId, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_LESSON",
      entityId: lesson.id,
      summary: `Added lesson "${lesson.title}" to chapter.`,
    });
    return ApiResponse.success(lesson, "Lesson added.", 201);
  });
}
