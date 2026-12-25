import type { LmsCourseStatus } from "@/generated/prisma/client";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import {
  requireCurrentTeacher,
  requireRole,
  requireTeacherClassSection,
  teacherClassScope,
} from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import {
  createLmsCourseSchema,
  lmsCourseStatusSchema,
} from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId") || undefined;
    const subjectId = searchParams.get("subjectId") || undefined;
    const search = searchParams.get("search") || undefined;
    const statusRaw = searchParams.get("status");
    const statusParsed = statusRaw
      ? lmsCourseStatusSchema.safeParse(statusRaw)
      : null;
    const status: LmsCourseStatus | undefined = statusParsed?.success
      ? statusParsed.data
      : undefined;

    const [academicYearId, teacherScope] = await Promise.all([
      resolveDefaultAcademicYearId(
        tenant.schoolId,
        searchParams.get("academicYearId"),
      ),
      tenant.role === "TEACHER"
        ? teacherClassScope(tenant.schoolId)
        : Promise.resolve(undefined),
    ]);

    const teacherClassIds = teacherScope
      ? [...new Set(teacherScope.map((pair) => pair.classId))]
      : undefined;

    const data = await lmsService.listCourses(tenant.schoolId, {
      academicYearId,
      classId,
      subjectId,
      status,
      search,
      teacherClassIds,
    });
    return ApiResponse.success(data);
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const body = await validateBody(req, createLmsCourseSchema);

    let fallbackTeacherId: string | null = null;
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(body.classId, body.sectionId || undefined);
      const teacher = await requireCurrentTeacher(tenant.schoolId);
      fallbackTeacherId = teacher.id;
    }

    const academicYearId =
      body.academicYearId ??
      (await resolveDefaultAcademicYearId(tenant.schoolId, null));

    const course = await lmsService.createCourse(
      tenant.schoolId,
      { ...body, academicYearId },
      fallbackTeacherId,
    );

    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_COURSE",
      entityId: course.id,
      summary: `Created LMS course: ${course.title}.`,
    });

    return ApiResponse.success(course, "Course created successfully.", 201);
  });
}
