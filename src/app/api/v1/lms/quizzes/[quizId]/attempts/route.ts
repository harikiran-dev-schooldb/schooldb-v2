import { apiHandler } from "@/lib/api";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ quizId: string }> };

export async function GET(_req: Request, context: Context) {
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

    const result = await lmsService.listQuizAttempts(tenant.schoolId, quizId);
    return ApiResponse.success(result);
  });
}
