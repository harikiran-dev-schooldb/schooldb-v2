import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string; quizId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId, quizId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      throw new ApiError(400, "Learner does not have an active batch or class enrollment.");
    }

    const session = await lmsService.startStudentQuizAttempt({
      schoolId: membership.schoolId,
      studentId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
      quizId,
    });

    return ApiResponse.success(session, "Exam timer started.", 201);
  });
}
