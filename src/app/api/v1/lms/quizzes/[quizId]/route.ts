import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { updateLmsQuizSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ quizId: string }> };

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;
    const body = await validateBody(req, updateLmsQuizSchema);

    const existing = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!existing) throw new ApiError(404, "Online exam not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const updated = await lmsService.updateQuiz(tenant.schoolId, quizId, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_QUIZ",
      entityId: updated.id,
      summary: `Updated LMS online exam "${updated.title}".`,
    });
    return ApiResponse.success(updated, "Online exam updated.");
  });
}

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;

    const existing = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!existing) throw new ApiError(404, "Online exam not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const deleted = await lmsService.deleteQuiz(tenant.schoolId, quizId);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_QUIZ",
      entityId: quizId,
      summary: `Deleted LMS online exam "${existing.title}".`,
    });
    return ApiResponse.success(deleted, "Online exam deleted.");
  });
}
