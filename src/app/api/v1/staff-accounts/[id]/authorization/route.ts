import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { toAuthorizationActor } from "@/lib/auth";
import { previewAuthorization } from "@/lib/authorization/preview";
import { teacherAccessSelect } from "@/lib/teacher-access";
import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { updateStaffAuthorizationProfile } from "@/features/designations/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await context.params;
    const body = (await request.json()) as {
      designationId?: string | null;
      permissionTemplateId?: string | null;
      customPermissionsEnabled?: boolean;
      permissions?: string[];
      actionPermissions?: string[];
      dataScope?: unknown;
    };
    const result = await updateStaffAuthorizationProfile(actor, id, body);
    return ApiResponse.success(result);
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await params;
    const member = await prisma.membership.findFirst({ where: { id, schoolId: actor.schoolId }, include: { school: true, user: true, schoolDesignation: true, permissionTemplate: true } });
    if (!member) throw new ApiError(404, "Staff account not found.");
    const teacher = member.role === "TEACHER" ? await prisma.teacher.findFirst({ where: { schoolId: actor.schoolId, clerkId: member.user.clerkUserId, active: true }, select: teacherAccessSelect }) : null;
    return ApiResponse.success(previewAuthorization({ ...toAuthorizationActor(member), teacherAccess: teacher }));
  });
}
