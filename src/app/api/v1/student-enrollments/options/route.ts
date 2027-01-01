import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

import { studentEnrollmentService } from "@/features/student-enrollments/services/student-enrollment.service";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireTenant();

    const { searchParams } =
      new URL(request.url);

    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      searchParams.get("academicYearId"),
    );

    const classId =
      searchParams.get("classId") ||
      undefined;

    const sectionId =
      searchParams.get("sectionId") ||
      undefined;

    const enrollments =
      await studentEnrollmentService.options(
        tenant.schoolId,
        {
          academicYearId,
          classId,
          sectionId,
        },
      );

    return ApiResponse.success(
      await studentContactReadRestricted(tenant) ? redactContactPhonesDeep(enrollments) : enrollments,
    );
  });
}