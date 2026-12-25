import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";
import { submitLmsQuizAttemptSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string; quizId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId, quizId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;
    const body = await validateBody(req, submitLmsQuizAttemptSchema);

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      throw new ApiError(400, "Learner does not have an active batch or class enrollment.");
    }

    const result = await lmsService.submitStudentQuizAttempt({
      schoolId: membership.schoolId,
      studentId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
      quizId,
      input: body,
    });

    return ApiResponse.success(result, "Exam submitted and graded.", 201);
  });
}
