import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";

import { studentEnrollmentService } from "@/features/student-enrollments/services/student-enrollment.service";
import { studentEnrollmentSchema } from "@/features/student-enrollments/schemas/student-enrollment.schema";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page") ?? 1));

    const pageSize = Math.min(
      100,
      Math.max(1, Number(searchParams.get("pageSize") ?? 25)),
    );

    const search = searchParams.get("search") || undefined;
    const syllabusId = searchParams.get("syllabusId") || undefined;
    const branchId = searchParams.get("branchId") || undefined;
    const classId = searchParams.get("classId") || undefined;
    const sectionId = searchParams.get("sectionId") || undefined;

    const result = await studentEnrollmentService.list(tenant.schoolId, {
      page,
      pageSize,
      search,
      syllabusId,
      branchId,
      classId,
      sectionId,
    });

    return ApiResponse.success(await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(result) : result);
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

    const body = await request.json();

    const input = studentEnrollmentSchema.parse(body);

    const enrollment = await studentEnrollmentService.create(
      tenant.schoolId,
      input,
      tenant.userId,
    );

    await recordAuditLog({
      actor: tenant,
      module: "STUDENT_RECORDS",
      action: "CREATE",
      entityType: "STUDENT_ENROLLMENT",
      entityId: enrollment.id,
      summary: "Created a student enrollment.",
      metadata: {
        studentId: input.studentId,
        academicYearId: input.academicYearId,
        classId: input.classId,
        sectionId: input.sectionId,
      },
    });

    return ApiResponse.success(await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(enrollment) : enrollment);
  });
}
