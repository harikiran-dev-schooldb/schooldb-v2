import { auth } from "@clerk/nextjs/server";
import { observeStaffSession } from "@/lib/staff-session-audit";
import {
  currentTeacherAccess,
  getEffectivePermissionsForMembership,
  requireMembership,
} from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { canUnlockAttendance } from "@/features/attendance/policy";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { serverContactHealth } from "@/features/privacy/server-contact-health";
import {
  hasModuleAccess,
  isModuleEnabledForSchool,
  STAFF_PERMISSION_MODULES,
} from "@/lib/staff-permissions";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const membership = await requireMembership();
    const { sessionId } = await auth();
    await observeStaffSession(membership, sessionId, "MOBILE_CONTEXT");
    const fullName = [membership.user.firstName, membership.user.lastName]
      .filter(Boolean)
      .join(" ");
    const access = membership.role === "TEACHER"
      ? await currentTeacherAccess(membership.schoolId)
      : null;
    const schoolLogoPath = publicSchoolLogoUrl(
      membership.school.slug,
      membership.school.logo,
      membership.school.updatedAt,
    );

    const effective = getEffectivePermissionsForMembership(membership);
    const effectiveMembership = {
      role: membership.role,
      customPermissionsEnabled:
        membership.customPermissionsEnabled || Boolean(effective.templateId),
      permissions: effective.modulePermissions,
    };

    return ApiResponse.success({
      userName: fullName || membership.user.email,
      schoolName: membership.school.name,
      schoolLogoUrl: schoolLogoPath
        ? new URL(schoolLogoPath, request.url).toString()
        : null,
      schoolSlug: membership.school.slug,
      role: membership.role,
      designation: membership.schoolDesignation?.name ?? membership.designation,
      // Additive Phase 4 fields (strictly backward-compatible for Android/web clients)
      designationId: membership.designationId ?? null,
      permissionTemplateId: effective.templateId,
      permissionTemplateName: effective.templateName,
      effectivePermissionSource: effective.source,
      actionPermissions: effective.actionPermissions,
      dataScope: effective.dataScope,
      contactStorage: await serverContactHealth(),
      phone: membership.user.phone,
      email: membership.user.email,
      imageUrl: membership.user.imageUrl,
      permissions: {
        canUnlockAttendance: canUnlockAttendance(
          membership.role,
          membership.schoolDesignation?.name ?? membership.designation,
        ),
      },
      teacherAccess: access
        ? {
            students: access.studentDetailsAccess,
            fees: access.feeAccess,
            results: access.resultAccess,
            timetable: access.timetableAccess,
            attendance: access.attendanceAccess,
            homework: access.homeworkAccess,
            exams: access.examAccess,
            marksEntry: access.marksEntryAccess,
          }
        : null,
      staffModules: STAFF_PERMISSION_MODULES
        .filter((module) => isModuleEnabledForSchool(membership.school, module.key) && hasModuleAccess(effectiveMembership, module.key, "VIEW"))
        .map((module) => module.key),
      staffManagedModules: STAFF_PERMISSION_MODULES
        .filter((module) => isModuleEnabledForSchool(membership.school, module.key) && hasModuleAccess(effectiveMembership, module.key, "MANAGE"))
        .map((module) => module.key),
    });
  });
}
