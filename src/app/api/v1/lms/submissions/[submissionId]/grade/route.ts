import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { gradeLmsSubmissionSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ submissionId: string }> };

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { submissionId } = await context.params;
    const body = await validateBody(req, gradeLmsSubmissionSchema);

    if (tenant.role === "TEACHER") {
      const existing = await lmsRepository.findSubmissionById(
        tenant.schoolId,
        submissionId,
      );
      if (!existing) throw new ApiError(404, "Submission not found.");
      await requireTeacherClassSection(
        existing.assignment.course.classId,
        existing.assignment.course.sectionId || undefined,
      );
    }

    const gradedByName =
      [tenant.user.firstName, tenant.user.lastName].filter(Boolean).join(" ") ||
      tenant.user.email ||
      "Staff";

    const graded = await lmsService.gradeSubmission({
      schoolId: tenant.schoolId,
      submissionId,
      input: body,
      gradedByUserId: tenant.userId,
      gradedByName,
    });

    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_SUBMISSION",
      entityId: graded.id,
      summary: `Graded submission for ${graded.studentName} (${graded.score ?? "unscored"}).`,
    });

    return ApiResponse.success(graded, "Grade saved.");
  });
}
