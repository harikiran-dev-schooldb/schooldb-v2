import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";
import { toggleLessonProgressSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;
    const body = await validateBody(req, toggleLessonProgressSchema);

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      throw new ApiError(400, "Student does not have an active class enrollment.");
    }

    const result = await lmsService.toggleStudentLessonProgress({
      schoolId: membership.schoolId,
      studentId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
      lessonId: body.lessonId,
      completed: body.completed,
      watchPercent: body.watchPercent,
      watchedSeconds: body.watchedSeconds,
    });

    return ApiResponse.success(
      result,
      result.completed ? "Lesson marked as completed." : "Lesson marked as incomplete.",
    );
  });
}
