import { mayEnterScopedOperation } from "./authorization/scope-boundary";
import { setAuditActor, markAuditDenialRecorded } from "./audit-context";
import { recordAuditLog } from "./audit";
import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { cache } from "react";

import { ApiError } from "./errors";
import { isAdmissionsPackageApiAllowed } from "./route-access";
import { prisma } from "./prisma";
import { requireSchoolSlug } from "./tenant-context";
import { PERMISSIONS, type Permission } from "./access-control";
import {
  isNonDelegableApiPath,
  permissionPolicyForRequest,
} from "./staff-permissions";
import {
  TEACHER_ACCESS_FIELDS,
  teacherAccessSelect,
  type TeacherAccessFeature,
} from "./teacher-access";
import {
  evaluateAuthorization,
  resolveEffectivePermissions,
} from "./authorization/engine";
import type {
  ActionResource,
  GranularAction,
} from "./authorization/actions";
import type { AuthorizationActor } from "./authorization/types";

export function toAuthorizationActor(
  membership: Awaited<ReturnType<typeof requireMembership>>,
): AuthorizationActor {
  return {
    userId: membership.userId,
    isUserActive: true,
    membershipId: membership.id,
    isMembershipActive: membership.isActive,
    schoolId: membership.schoolId,
    role: membership.role,
    designation: membership.schoolDesignation?.name ?? membership.designation,
    designationId: membership.designationId,
    permissionTemplateId: membership.permissionTemplateId,
    permissionTemplate: membership.permissionTemplate
      ? {
          id: membership.permissionTemplate.id,
          name: membership.permissionTemplate.name,
          baseRole: membership.permissionTemplate.baseRole,
          isActive: membership.permissionTemplate.isActive,
          modulePermissions: membership.permissionTemplate.modulePermissions,
          actionPermissions: membership.permissionTemplate.actionPermissions,
          defaultScope: membership.permissionTemplate.defaultScope,
        }
      : null,
    isPrivacyAuthority: membership.isPrivacyAuthority,
    authorizationVersion: membership.authorizationVersion,
    customPermissionsEnabled: membership.customPermissionsEnabled,
    permissions: membership.permissions,
    actionPermissions: membership.actionPermissions,
    dataScope: membership.dataScope,
    school: membership.school,
  };
}

export function getEffectivePermissionsForMembership(
  membership: Awaited<ReturnType<typeof requireMembership>>,
) {
  return resolveEffectivePermissions(toAuthorizationActor(membership));
}

export const requireMembership = cache(async function requireMembership(schoolSlug?: string) {
  const { userId } = await auth();

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkUserId: userId,
    },
  });

  if (!user) {
    throw new ApiError(403, "User is not provisioned for SchoolDB");
  }

  const requestHeaders = await headers();
  let requestedSchoolSlug: string;

  try {
    requestedSchoolSlug = requireSchoolSlug(
      schoolSlug ?? requestHeaders.get("x-school-slug"),
    );
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error ? error.message : "Invalid school context",
    );
  }

  const membership = await prisma.membership.findFirst({
    where: {
      userId: user.id,
      isActive: true,
      school: {
        slug: requestedSchoolSlug,
      },
    },
    include: {
      school: true,
      user: true,
      schoolDesignation: true,
      permissionTemplate: true,
    },
  });

  if (!membership) {
    throw new ApiError(403, "No active membership for this school");
  }

  setAuditActor(membership);
  return membership;
});

export async function requireTenant(schoolSlug?: string) {
  const membership = await requireMembership(schoolSlug);
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-school-pathname");
  const method = requestHeaders.get("x-school-method");

  if (!isAdmissionsPackageApiAllowed(membership.school, pathname ?? "", membership.role, method)) {
    throw new ApiError(403, "This operation is not enabled in this school package");
  }

  const effectiveScope = resolveEffectivePermissions(toAuthorizationActor(membership)).dataScope;
  if (!mayEnterScopedOperation(membership.role, effectiveScope.level, pathname, method, membership.school.slug)) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Operation requires a resource-aware scope handler.", outcome: "DENIED", metadata: { reason: "SCOPE_HANDLER_REQUIRED", layer: 4 } });
    markAuditDenialRecorded();
    throw new ApiError(403, "This operation is unavailable for the assigned data scope.");
  }

  const policy = permissionPolicyForRequest(pathname, membership.school.slug, method);
  const decision = evaluateAuthorization({
    actor: toAuthorizationActor(membership),
    requireOperationalRole: true,
    modulePolicy: policy
      ? {
          modules: policy.modules,
          required: policy.required,
          delegable: !isNonDelegableApiPath(pathname),
        }
      : null,
  });

  if (!decision.allowed) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Server authorization denied.", outcome: "DENIED", metadata: { reason: decision.reason, layer: decision.layer } });
    markAuditDenialRecorded();
    throw new ApiError(decision.status, decision.message);
  }

  return membership;
}

/**
 * Enforces an exact base-role allowlist that can NEVER be overridden by
 * `customPermissionsEnabled` or URL-prefix module policies (`CV-03`).
 */
export async function requireRoleStrict(
  allowedRoles: string[],
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  const decision = evaluateAuthorization({
    actor: toAuthorizationActor(membership),
    strictRoles: allowedRoles,
    delegable: false,
  });

  if (!decision.allowed) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Server authorization denied.", outcome: "DENIED", metadata: { reason: decision.reason, layer: decision.layer } });
    markAuditDenialRecorded();
    throw new ApiError(decision.status, decision.message);
  }

  return membership;
}

export async function requireRole(allowedRoles: string[], schoolSlug?: string) {
  const membership = await requireTenant(schoolSlug);

  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-school-pathname");
  const method = requestHeaders.get("x-school-method");
  const policy = permissionPolicyForRequest(pathname, membership.school.slug, method);

  const decision = evaluateAuthorization({
    actor: toAuthorizationActor(membership),
    allowedRoles,
    delegable: !isNonDelegableApiPath(pathname),
    modulePolicy: policy
      ? {
          modules: policy.modules,
          required: policy.required,
          delegable: !isNonDelegableApiPath(pathname),
        }
      : null,
  });

  if (!decision.allowed) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Server authorization denied.", outcome: "DENIED", metadata: { reason: decision.reason, layer: decision.layer } });
    markAuditDenialRecorded();
    throw new ApiError(decision.status, decision.message);
  }

  return membership;
}

export async function requirePermission(
  permission: Permission,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-school-pathname");
  const method = requestHeaders.get("x-school-method");
  const policy = permissionPolicyForRequest(pathname, membership.school.slug, method);

  const teacherFeature =
    membership.role === "TEACHER"
      ? permission === PERMISSIONS.STUDENT_DIRECTORY_READ
        ? "STUDENTS"
        : permission === PERMISSIONS.ATTENDANCE_READ
          ? "ATTENDANCE"
          : permission === PERMISSIONS.FEE_READ
            ? "FEES"
            : undefined
      : undefined;

  const teacherAccess = teacherFeature
    ? await requireCurrentTeacher(membership.schoolId)
    : null;

  const decision = evaluateAuthorization({
    actor: {
      ...toAuthorizationActor(membership),
      teacherAccess,
    },
    permission,
    delegable: !isNonDelegableApiPath(pathname),
    modulePolicy: policy
      ? {
          modules: policy.modules,
          required: policy.required,
          delegable: !isNonDelegableApiPath(pathname),
        }
      : null,
    teacherFeature,
  });

  if (!decision.allowed) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Server authorization denied.", outcome: "DENIED", metadata: { reason: decision.reason, layer: decision.layer } });
    markAuditDenialRecorded();
    throw new ApiError(decision.status, decision.message);
  }

  return membership;
}

/**
 * Enforces a granular resource + action permission through the central
 * authorization engine (deny-by-default for unknown resources/actions).
 */
export async function requireGranularAction(
  resource: ActionResource,
  action: GranularAction,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  const decision = evaluateAuthorization({
    actor: toAuthorizationActor(membership),
    action: { resource, action },
  });

  if (!decision.allowed) {
    await recordAuditLog({ actor: membership, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Server authorization denied.", outcome: "DENIED", metadata: { reason: decision.reason, layer: decision.layer } });
    markAuditDenialRecorded();
    throw new ApiError(decision.status, decision.message);
  }

  return membership;
}

export async function requireCurrentTeacher(schoolId: string) {
  const { userId } = await auth();

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const teacher = await prisma.teacher.findFirst({
    where: {
      schoolId,
      clerkId: userId,
      active: true,
    },
  });

  if (teacher) {
    return teacher;
  }

  throw new ApiError(
    403,
    "You are not securely linked to an active teacher account for this school. Ask an administrator to repair the account link.",
  );
}

export async function requireTeacherFeatureAccess(
  feature: TeacherAccessFeature,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  if (membership.role !== "TEACHER") return membership;

  const teacher = await requireCurrentTeacher(membership.schoolId);
  if (!teacher[TEACHER_ACCESS_FIELDS[feature]]) {
    throw new ApiError(403, "This teacher access has been disabled by the school administrator");
  }
  return membership;
}

export async function requireAnyTeacherFeatureAccess(
  features: TeacherAccessFeature[],
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  if (membership.role !== "TEACHER") return membership;

  const teacher = await requireCurrentTeacher(membership.schoolId);
  if (!features.some((feature) => teacher[TEACHER_ACCESS_FIELDS[feature]])) {
    throw new ApiError(403, "This teacher access has been disabled by the school administrator");
  }
  return membership;
}

export async function currentTeacherAccess(schoolId: string) {
  const teacher = await requireCurrentTeacher(schoolId);
  return prisma.teacher.findUniqueOrThrow({
    where: { id: teacher.id },
    select: teacherAccessSelect,
  });
}

export async function teacherAllocationScope(schoolId: string) {
  const teacher = await requireCurrentTeacher(schoolId);
  return prisma.teacherAllocation.findMany({
    where: { schoolId, teacherId: teacher.id, active: true },
    distinct: ["academicYearId", "classId", "sectionId", "subjectId"],
    select: {
      academicYearId: true,
      classId: true,
      sectionId: true,
      subjectId: true,
    },
  });
}

export async function classTeacherScope(schoolId: string) {
  const teacher = await requireCurrentTeacher(schoolId);
  return prisma.classTeacherAssignment.findMany({
    where: { schoolId, teacherId: teacher.id, active: true },
    distinct: ["academicYearId", "classId", "sectionId"],
    select: {
      id: true,
      academicYearId: true,
      classId: true,
      sectionId: true,
    },
  });
}

export async function teacherClassScope(schoolId: string) {
  const [subjectAllocations, classAssignments] = await Promise.all([
    teacherAllocationScope(schoolId),
    classTeacherScope(schoolId),
  ]);
  const unique = new Map<string, { academicYearId: string; classId: string; sectionId: string }>();
  for (const item of [...subjectAllocations, ...classAssignments]) {
    unique.set(`${item.academicYearId}:${item.classId}:${item.sectionId}`, {
      academicYearId: item.academicYearId,
      classId: item.classId,
      sectionId: item.sectionId,
    });
  }
  return Array.from(unique.values());
}

export async function requireTeacherStudent(
  studentId: string,
  academicYearId?: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);
  if (membership.role !== "TEACHER") return membership;

  const scope = await teacherClassScope(membership.schoolId);
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      schoolId: membership.schoolId,
      studentId,
      active: true,
      student: { status: "ACTIVE" },
      ...(academicYearId ? { academicYearId } : {}),
      OR: scope.map((item) => ({
        academicYearId: item.academicYearId,
        classId: item.classId,
        sectionId: item.sectionId,
      })),
    },
    select: { id: true },
  });
  if (!enrollment) {
    throw new ApiError(403, "This student is not in one of your assigned classes");
  }
  return membership;
}

export async function requireTeacherAllocation(
  allocationId: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action",
      );
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const allocation = await prisma.teacherAllocation.findFirst({
    where: {
      id: allocationId,
      schoolId: membership.schoolId,
      teacherId: teacher.id,
      active: true,
    },
  });

  if (!allocation) {
    throw new ApiError(403, "This teaching allocation is not assigned to you");
  }

  return membership;
}

export async function requireTeacherTimetable(
  timetableId: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action",
      );
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const timetable = await prisma.timetable.findFirst({
    where: {
      id: timetableId,
      schoolId: membership.schoolId,
      active: true,
      teacherAllocation: {
        teacherId: teacher.id,
        active: true,
      },
    },
  });

  if (!timetable) {
    throw new ApiError(403, "This timetable is not assigned to you");
  }

  return membership;
}

export async function requireTeacherAttendanceSession(
  sessionId: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action",
      );
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const session = await prisma.attendanceSession.findFirst({
    where: {
      id: sessionId,
      schoolId: membership.schoolId,
    },
    select: {
      teacherId: true,
      academicYearId: true,
      classId: true,
      sectionId: true,
      sessionType: true,
    },
  });

  if (!session) {
    throw new ApiError(403, "This attendance session is not assigned to you");
  }

  if (session.sessionType === "PERIOD") {
    if (session.teacherId !== teacher.id) {
      throw new ApiError(403, "This attendance session is not assigned to you");
    }
    return membership;
  }

  const assignment = await prisma.classTeacherAssignment.findFirst({
    where: {
      schoolId: membership.schoolId,
      academicYearId: session.academicYearId,
      teacherId: teacher.id,
      classId: session.classId,
      sectionId: session.sectionId,
      active: true,
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new ApiError(403, "This attendance session is not assigned to you");
  }

  return membership;
}

export async function requireTeacherClassSection(
  classId: string,
  sectionId?: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action",
      );
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const [allocation, classTeacherAssignment] = await Promise.all([
    prisma.teacherAllocation.findFirst({
      where: {
        schoolId: membership.schoolId,
        teacherId: teacher.id,
        classId,
        ...(sectionId ? { sectionId } : {}),
        active: true,
      },
      select: { id: true },
    }),
    prisma.classTeacherAssignment.findFirst({
      where: {
        schoolId: membership.schoolId,
        teacherId: teacher.id,
        classId,
        ...(sectionId ? { sectionId } : {}),
        active: true,
      },
      select: { id: true },
    }),
  ]);

  if (!allocation && !classTeacherAssignment) {
    throw new ApiError(403, "This class or section is not assigned to you");
  }

  return membership;
}

export async function requireClassTeacherClassSection(
  classId: string,
  sectionId: string,
  academicYearId?: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(403, "You do not have permission to perform this action");
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const assignment = await prisma.classTeacherAssignment.findFirst({
    where: {
      schoolId: membership.schoolId,
      teacherId: teacher.id,
      classId,
      sectionId,
      ...(academicYearId ? { academicYearId } : {}),
      active: true,
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new ApiError(403, "Only the assigned class teacher can manage this class-level workflow");
  }

  return membership;
}

export async function requireTeacherExamSchedule(
  scheduleId: string,
  sectionId: string,
  schoolSlug?: string,
) {
  const membership = await requireTenant(schoolSlug);

  if (membership.role !== "TEACHER") {
    if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action",
      );
    }
    return membership;
  }

  const teacher = await requireCurrentTeacher(membership.schoolId);
  const schedule = await prisma.examSchedule.findFirst({
    where: {
      id: scheduleId,
      schoolId: membership.schoolId,
    },
    select: {
      classId: true,
      sectionId: true,
      subjectId: true,
      exam: {
        select: {
          academicYearId: true,
        },
      },
    },
  });

  if (!schedule) {
    throw new ApiError(404, "Exam schedule not found");
  }

  if (schedule.sectionId && schedule.sectionId !== sectionId) {
    throw new ApiError(403, "This exam schedule is not assigned to you");
  }

  const [allocation, classTeacherAssignment] = await Promise.all([
    prisma.teacherAllocation.findFirst({
      where: {
        schoolId: membership.schoolId,
        teacherId: teacher.id,
        academicYearId: schedule.exam.academicYearId,
        classId: schedule.classId,
        subjectId: schedule.subjectId,
        sectionId,
        active: true,
      },
      select: { id: true },
    }),
    prisma.classTeacherAssignment.findFirst({
      where: {
        schoolId: membership.schoolId,
        teacherId: teacher.id,
        academicYearId: schedule.exam.academicYearId,
        classId: schedule.classId,
        sectionId,
        active: true,
      },
      select: { id: true },
    }),
  ]);

  if (!allocation && !classTeacherAssignment) {
    throw new ApiError(403, "This exam subject is not assigned to you");
  }

  return membership;
}
