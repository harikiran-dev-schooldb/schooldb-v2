import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { requireRole, requireTeacherFeatureAccess, requireTeacherStudent, requireTenant } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";

import {
  studentFeeAssignmentSchema,
} from "@/features/student-fees/schemas/student-fee.schema";

import {
  studentFeeService,
} from "@/features/student-fees/services/student-fee.service";

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireTenant();

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId") || undefined;

    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("FEES");
      if (!studentId) throw new Error("Student is required for teacher fee access.");
      await requireTeacherStudent(studentId);
    }

    const fees = await studentFeeService.list(
      tenant.schoolId,
      studentId,
    );

    return ApiResponse.success(await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(fees) : fees);
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
    ]);

    const body = await validateBody(
      req,
      studentFeeAssignmentSchema,
    );

    const fee = await studentFeeService.assign(
      tenant.schoolId,
      body,
      tenant.userId,
    );

    return ApiResponse.success(
      await contactPrivacyEnforced(tenant.schoolId) ? redactContactPhonesDeep(fee) : fee,
      "Fee plan assigned to student successfully.",
      201,
    );
  });
}
