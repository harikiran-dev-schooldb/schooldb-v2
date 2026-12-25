import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ studentId: string }> };

export async function GET(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    const { searchParams } = new URL(req.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? undefined;
    const subjectId = searchParams.get("subjectId") ?? undefined;

    const { membership, enrollment } = await requireStudentAccess(
      schoolSlug,
      studentId,
    );
    if (!enrollment) {
      return ApiResponse.success({ items: [] });
    }

    const items = await lmsService.getStudentCourses({
      schoolId: membership.schoolId,
      studentId,
      academicYearId: enrollment.academicYearId,
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
      subjectId,
    });

    return ApiResponse.success({ items });
  });
}
