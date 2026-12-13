import { after } from "next/server";
import { processAccountProvisioning } from "@/features/auth/account-provision-queue";
import { convertAdmissionSchema } from "@/features/admissions/admission.schema";
import { convertAdmission } from "@/features/admissions/admission.service";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed,usesStrictModuleAccess } from "@/lib/route-access";
import { ApiResponse } from "@/lib/response";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    if(!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role))throw new ApiError(403,"Administrator required for enrollment and fee assignment.");
    const { id } = await params;
    const input = await convertAdmissionSchema.parseAsync(await request.json());
    if (input.reuse && (!canManageSchoolPrivacy(actor) || !hasModuleAccess(actor, "ADMISSIONS", "MANAGE") || !hasModuleAccess(actor, "STUDENTS", "MANAGE"))) throw new ApiError(403, "Principal or Super Admin with admissions and student management access required for number reuse.");
    if(input.feePlanId&&usesStrictModuleAccess(actor.school)&&!isRouteAllowed(actor.school,"fees/plans"))throw new ApiError(403,"ERP fee assignment is not enabled for this school.");
    const changedBy =
      [actor.user.firstName, actor.user.lastName].filter(Boolean).join(" ") ||
      actor.designation ||
      "School administrator";
    const student = await convertAdmission({
      id,
      schoolId: actor.schoolId,
      ...input,
      changedBy,
      performedByUserId: actor.userId,
      reuseActorRole: input.reuse ? actor.role : undefined,
    });
    after(async () => { await processAccountProvisioning(actor.schoolId).catch(console.error); });
    await recordAuditLog({
      actor,
      module: "ADMISSIONS",
      action: "CREATE",
      entityType: "STUDENT",
      entityId: student.id,
      summary: `Converted an online application into student ${student.fullName || student.admissionNo} (${student.admissionNo}).`,
    });
    return ApiResponse.success(
      student,
      `Student created successfully. ${student.loginAccess.message}`,
      201,
    );
  });
}

export const maxDuration = 60;
