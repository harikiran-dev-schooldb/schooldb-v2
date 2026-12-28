import { apiHandler } from "@/lib/api";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import {
  classTeacherScope,
  requireCurrentTeacher,
  requirePermission,
  requireTeacherFeatureAccess,
} from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { ApiResponse } from "@/lib/response";

import { attendanceService } from "@/features/attendance/services/attendance.service";
import { teacherAttendanceHistoryScope } from "@/features/attendance/services/attendance-history-scope";

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.ATTENDANCE_READ);
    let teacherScope: ReturnType<typeof teacherAttendanceHistoryScope> | undefined;
    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("ATTENDANCE");
      const [teacher, assignments] = await Promise.all([
        requireCurrentTeacher(tenant.schoolId),
        classTeacherScope(tenant.schoolId),
      ]);
      teacherScope = teacherAttendanceHistoryScope(teacher.id, assignments);
    }

    const { searchParams } =
      new URL(req.url);

    const page = Number(
      searchParams.get("page") ?? 1
    );

    const pageSize = Number(
      searchParams.get("pageSize") ?? 25
    );

    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      searchParams.get("academicYearId"),
    );

    const syllabusId =
      searchParams.get("syllabusId") ??
      undefined;

    const branchId =
      searchParams.get("branchId") ??
      undefined;

    const classId =
      searchParams.get("classId") ??
      undefined;

    const sectionId =
      searchParams.get("sectionId") ??
      undefined;

    const date =
      searchParams.get("date") ??
      undefined;

    const statusParam = searchParams.get("status");
    if (
      statusParam &&
      statusParam !== "COMPLETED" &&
      statusParam !== "PENDING"
    ) {
      return ApiResponse.error("Invalid attendance status filter.", 400);
    }

    const status =
      statusParam === "COMPLETED" || statusParam === "PENDING"
        ? statusParam
        : undefined;

    const result =
      await attendanceService.listSessions(
        tenant.schoolId,
        {
          page,
          pageSize,
          academicYearId,
          syllabusId,
          branchId,
          classId,
          sectionId,
          date,
          status,
          scope: teacherScope,
        }
      );

    return ApiResponse.success(result);
  });
}
