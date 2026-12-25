import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { createLmsQuizQuestionSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ quizId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { quizId } = await context.params;
    const body = await validateBody(req, createLmsQuizQuestionSchema);

    const existing = await lmsRepository.findQuizById(tenant.schoolId, quizId);
    if (!existing) throw new ApiError(404, "Online exam not found.");
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const question = await lmsService.createQuizQuestion(
      tenant.schoolId,
      quizId,
      body,
    );
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_QUIZ_QUESTION",
      entityId: question.id,
      summary: `Added question to online exam "${existing.title}".`,
    });
    return ApiResponse.success(question, "Exam question added.", 201);
  });
}
