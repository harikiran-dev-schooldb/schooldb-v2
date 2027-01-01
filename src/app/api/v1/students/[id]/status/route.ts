import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { NextRequest } from "next/server";

import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requireRole } from "@/lib/auth";

import { changeStudentStatusSchema } from "@/features/students/schemas/change-status.schema";
import { studentService } from "@/features/students/services/student.service";
import { recordAuditLog } from "@/lib/audit";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { ApiError } from "@/lib/errors";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

    const { id } = await params;

    const body = await req.json();

    const data = changeStudentStatusSchema.parse(body);
    if (data.admissionCancellation && (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(tenant.role) || !hasModuleAccess(tenant, "ADMISSIONS", "MANAGE") || !isRouteAllowed(tenant.school, "admissions"))) throw new ApiError(403, "Admissions management access required.");

    const student = await studentService.changeStatus(
      id,
      tenant.schoolId,
      data.status,
      data.remarks,
      tenant.userId,
      data.admissionCancellation,
    );

    await recordAuditLog({
      actor: tenant,
      module: "STUDENTS",
      action: "UPDATE",
      entityType: "STUDENT",
      entityId: student.id,
      summary: `Changed ${student.fullName || student.admissionNo} to ${data.status.toLowerCase().replaceAll("_", " ")}.`,
      metadata: { status: data.status, hasRemarks: Boolean(data.remarks), admissionCancellation: Boolean(data.admissionCancellation) },
    });

    return ApiResponse.success(data.admissionCancellation ? { id: student.id, status: student.status } : await studentContactReadRestricted(tenant) ? redactContactPhonesDeep(student) : student, data.admissionCancellation ? "Admission cancelled. Existing receipts retained." : "Student status updated successfully.");
  });
}
