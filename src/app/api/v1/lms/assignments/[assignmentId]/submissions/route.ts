import { apiHandler } from "@/lib/api";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ assignmentId: string }> };

export async function GET(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { assignmentId } = await context.params;

    if (tenant.role === "TEACHER") {
      const existing = await lmsRepository.findAssignmentById(
        tenant.schoolId,
        assignmentId,
      );
      if (!existing) throw new ApiError(404, "Assignment not found.");
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const data = await lmsService.listAssignmentSubmissions(
      tenant.schoolId,
      assignmentId,
    );
    return ApiResponse.success(data);
  });
}
