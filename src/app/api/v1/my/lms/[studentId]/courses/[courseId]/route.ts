import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string; courseId: string }> };

export async function GET(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId, courseId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      throw new ApiError(400, "Student does not have an active class enrollment.");
    }

    const course = await lmsService.getStudentCourseDetail({
      schoolId: membership.schoolId,
      studentId,
      courseId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
    });
    if (!course) {
      throw new ApiError(404, "Course not found.");
    }

    return ApiResponse.success(course);
  });
}
