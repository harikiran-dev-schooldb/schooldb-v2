import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ questionId: string }> };

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { questionId } = await context.params;

    const existing = await lmsRepository.findQuizQuestionById(
      tenant.schoolId,
      questionId,
    );
    if (!existing) throw new ApiError(404, "Exam question not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        existing.quiz.course.classId,
        existing.quiz.course.sectionId || undefined,
      );
    }

    const deleted = await lmsService.deleteQuizQuestion(
      tenant.schoolId,
      questionId,
    );
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_QUIZ_QUESTION",
      entityId: questionId,
      summary: `Deleted a question from LMS online exam.`,
    });
    return ApiResponse.success(deleted, "Exam question deleted.");
  });
}
