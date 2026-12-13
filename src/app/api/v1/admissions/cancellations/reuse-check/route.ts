import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { requireTenant } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { checkCancelledAdmissionNumber } from "@/features/admissions/admission-number-reuse";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!canManageSchoolPrivacy(actor) || !hasModuleAccess(actor, "ADMISSIONS", "MANAGE") || !hasModuleAccess(actor, "STUDENTS", "MANAGE") || !isRouteAllowed(actor.school, "admissions")) throw new ApiError(403, "Principal or Super Admin with admissions and student management access required.");
    const admissionNo = z.string().trim().min(1).max(50).parse(new URL(request.url).searchParams.get("admissionNo"));
    const result = await runSerializableTransaction(tx => checkCancelledAdmissionNumber(tx, actor.schoolId, admissionNo));
    return ApiResponse.success({ cancellationId: result.cancellationId, admissionNo: result.student.admissionNo, studentName: result.student.fullName, cancelledAt: result.cancelledAt });
  });
}
