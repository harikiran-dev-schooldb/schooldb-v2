import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";
import { submitLmsAssignmentSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string; assignmentId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId, assignmentId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;
    const body = await validateBody(req, submitLmsAssignmentSchema);

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      throw new ApiError(400, "Student does not have an active class enrollment.");
    }

    const submission = await lmsService.submitStudentAssignment({
      schoolId: membership.schoolId,
      studentId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
      assignmentId,
      input: body,
    });

    return ApiResponse.success(submission, "Assignment submitted.", 201);
  });
}
