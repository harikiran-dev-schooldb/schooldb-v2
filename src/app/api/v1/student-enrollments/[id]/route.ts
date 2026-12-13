import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { recordAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";

import { studentEnrollmentService } from "@/features/student-enrollments/services/student-enrollment.service";
import { studentEnrollmentSchema } from "@/features/student-enrollments/schemas/student-enrollment.schema";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(request: Request, { params }: RouteParams) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await params;
    const targetClassId = new URL(request.url).searchParams.get("targetClassId");

    if (targetClassId) {
      const preview = await studentEnrollmentService.previewClassChange(
        id,
        tenant.schoolId,
        targetClassId,
      );

      return ApiResponse.success(preview);
    }

    const enrollment = await studentEnrollmentService.get(id, tenant.schoolId);

    return ApiResponse.success(await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(enrollment) : enrollment);
  });
}

export async function PUT(request: Request, { params }: RouteParams) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

    const { id } = await params;

    const body = await request.json();

    const input = studentEnrollmentSchema.parse(body);
    if (input.paidClassCorrection && (!canManageSchoolPrivacy(tenant) || !hasModuleAccess(tenant, "FEES", "MANAGE") || !isRouteAllowed(tenant.school, "fees/payments") || !input.active)) throw new ApiError(403, "Active paid-class correction requires Principal or Super Admin with fee management access.");

    const enrollment = await studentEnrollmentService.update(
      id,
      tenant.schoolId,
      input,
      tenant.userId,
    );

    await recordAuditLog({
      actor: tenant,
      module: "STUDENT_RECORDS",
      action: "UPDATE",
      entityType: "STUDENT_ENROLLMENT",
      entityId: id,
      summary: "Updated a student enrollment.",
      metadata: {
        academicYearId: input.academicYearId,
        classId: input.classId,
        sectionId: input.sectionId,
        active: input.active,
        ...(input.paidClassCorrection ? { paidClassCorrection: true, reason: input.paidClassCorrection.reason } : {}),
      },
    });

    return ApiResponse.success(await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(enrollment) : enrollment);
  });
}
