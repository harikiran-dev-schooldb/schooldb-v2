import { isStudentIdAccessible } from "../access-control.ts";

export const DATA_SCOPE_LEVELS = [
  "OWN",
  "ASSIGNED",
  "CLASS",
  "SECTION",
  "SCHOOL",
] as const;

export type DataScopeLevel = (typeof DATA_SCOPE_LEVELS)[number];

/**
 * DEPARTMENT is explicitly deferred because prisma/schema.prisma has no
 * Department model or departmentId column. Any attempt to configure DEPARTMENT
 * is rejected fail-closed.
 */
export const DEFERRED_DATA_SCOPES = ["DEPARTMENT"] as const;

export type DataScopeConfig = {
  level: DataScopeLevel;
  classIds?: string[];
  sectionIds?: string[];
};

export type ClassSectionAssignment = {
  academicYearId: string;
  classId: string;
  sectionId: string;
};

export type SupportActorScope = {
  schoolId: string;
  userId: string;
  isAdmin: boolean;
};

export type SupportTicketScope = {
  schoolId: string;
  createdById: string | null;
  assignedToId: string | null;
};

export type ActorScopeContext = {
  userId: string;
  schoolId: string;
  teacherAssignments?: readonly ClassSectionAssignment[];
  linkedStudentIds?: readonly string[];
  ownStudentId?: string | null;
};

export type DataScopeTarget = {
  schoolId?: string | null;
  ownerUserId?: string | null;
  studentId?: string | null;
  classId?: string | null;
  sectionId?: string | null;
  academicYearId?: string | null;
};

const VALID_SCOPE_LEVEL_SET = new Set<string>(DATA_SCOPE_LEVELS);

const SCOPE_RANK: Record<DataScopeLevel, number> = {
  OWN: 1,
  ASSIGNED: 2,
  SECTION: 3,
  CLASS: 4,
  SCHOOL: 5,
};

function normalizeIdList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const unique = new Set<string>();
  for (const item of values) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed.length > 0 && trimmed.length <= 64) {
        unique.add(trimmed);
      }
    }
  }
  return Array.from(unique).sort();
}

export function normalizeDataScope(raw: unknown): DataScopeConfig | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  const level = typeof candidate.level === "string" ? candidate.level.trim().toUpperCase() : "";
  if (!VALID_SCOPE_LEVEL_SET.has(level)) {
    return null;
  }

  const typedLevel = level as DataScopeLevel;
  const classIds = normalizeIdList(candidate.classIds);
  const sectionIds = normalizeIdList(candidate.sectionIds);

  if (typedLevel === "CLASS") {
    return { level: "CLASS", classIds };
  }
  if (typedLevel === "SECTION") {
    return { level: "SECTION", classIds, sectionIds };
  }
  return { level: typedLevel };
}

export function getDefaultDataScopeForRole(role: string): DataScopeConfig {
  switch (role) {
    case "SUPER_ADMIN":
    case "SCHOOL_ADMIN":
    case "ACCOUNTANT":
    case "RECEPTIONIST":
      return { level: "SCHOOL" };
    case "TEACHER":
      return { level: "ASSIGNED" };
    case "PARENT":
    case "STUDENT":
    default:
      return { level: "OWN" };
  }
}

/**
 * Returns true if `candidate` is strictly narrower than or equal to `ceiling`.
 * Used for delegation-boundary validation and scope-narrowing revocation checks.
 */
export function isScopeWithinCeiling(
  candidate: DataScopeConfig,
  ceiling: DataScopeConfig,
): boolean {
  if (ceiling.level === "SCHOOL") return true;
  if (candidate.level === "SCHOOL") return false;

  if (candidate.level === "OWN") {
    return true;
  }
  if (ceiling.level === "OWN") {
    return false;
  }

  if (candidate.level === "ASSIGNED" && ceiling.level === "ASSIGNED") {
    return true;
  }

  if (candidate.level === "CLASS" && ceiling.level === "CLASS") {
    const allowed = new Set(ceiling.classIds ?? []);
    return (candidate.classIds ?? []).every((id) => allowed.has(id));
  }

  if (candidate.level === "SECTION" && ceiling.level === "SECTION") {
    const allowedSections = new Set(ceiling.sectionIds ?? []);
    return (candidate.sectionIds ?? []).every((id) => allowedSections.has(id));
  }

  if (candidate.level === "SECTION" && ceiling.level === "CLASS") {
    const allowedClasses = new Set(ceiling.classIds ?? []);
    const candidateClasses = candidate.classIds ?? [];
    return candidateClasses.length > 0 && candidateClasses.every((id) => allowedClasses.has(id));
  }

  return SCOPE_RANK[candidate.level] <= SCOPE_RANK[ceiling.level];
}

export function didScopeNarrow(
  previous: DataScopeConfig,
  next: DataScopeConfig,
): boolean {
  return !isScopeWithinCeiling(previous, next);
}

export function isSameTenant(
  actorSchoolId: string | null | undefined,
  resourceSchoolId: string | null | undefined,
): boolean {
  return Boolean(actorSchoolId && resourceSchoolId && actorSchoolId === resourceSchoolId);
}

export function isTeacherAssignedToClassSection(
  assignments: readonly ClassSectionAssignment[],
  target: {
    academicYearId?: string | null;
    classId: string;
    sectionId?: string | null;
  },
): boolean {
  return assignments.some(
    (item) =>
      item.classId === target.classId &&
      (!target.sectionId || item.sectionId === target.sectionId) &&
      (!target.academicYearId || item.academicYearId === target.academicYearId),
  );
}

export function isStudentAccessibleToSelfService(
  accessibleStudents: readonly { id: string }[],
  targetStudentId: string | null | undefined,
): boolean {
  if (!targetStudentId) return false;
  return isStudentIdAccessible(accessibleStudents, targetStudentId);
}

export function isSupportTicketVisibleToActor(
  actor: SupportActorScope,
  ticket: SupportTicketScope,
): boolean {
  if (!isSameTenant(actor.schoolId, ticket.schoolId)) {
    return false;
  }
  if (actor.isAdmin) {
    return true;
  }
  return ticket.createdById === actor.userId || ticket.assignedToId === actor.userId;
}

export function isSelfOwnedResource(
  actorUserId: string | null | undefined,
  ownerUserId: string | null | undefined,
): boolean {
  return Boolean(actorUserId && ownerUserId && actorUserId === ownerUserId);
}

/**
 * Evaluates whether a target resource falls inside the actor's effective DataScope.
 * Fail-closed on tenant mismatch or missing scope identifiers.
 */
export function isResourceInDataScope(
  scope: DataScopeConfig,
  actor: ActorScopeContext,
  target: DataScopeTarget,
): boolean {
  if (target.schoolId && target.schoolId !== actor.schoolId) {
    return false;
  }

  switch (scope.level) {
    case "SCHOOL":
      return true;

    case "CLASS": {
      if (!target.classId) return false;
      const allowed = scope.classIds ?? [];
      return allowed.includes(target.classId);
    }

    case "SECTION": {
      if (!target.sectionId) return false;
      const allowed = scope.sectionIds ?? [];
      return allowed.includes(target.sectionId);
    }

    case "ASSIGNED": {
      const assignments = actor.teacherAssignments ?? [];
      if (target.classId) {
        return isTeacherAssignedToClassSection(assignments, {
          academicYearId: target.academicYearId,
          classId: target.classId,
          sectionId: target.sectionId,
        });
      }
      if (target.ownerUserId) {
        return isSelfOwnedResource(actor.userId, target.ownerUserId);
      }
      return false;
    }

    case "OWN": {
      if (target.ownerUserId && isSelfOwnedResource(actor.userId, target.ownerUserId)) {
        return true;
      }
      if (target.studentId) {
        if (actor.ownStudentId && actor.ownStudentId === target.studentId) {
          return true;
        }
        if (actor.linkedStudentIds && actor.linkedStudentIds.includes(target.studentId)) {
          return true;
        }
      }
      return false;
    }

    default:
      return false;
  }
}

/**
 * Database-query-level Prisma filter for `Student` queries, always anchored to `schoolId`.
 */
export function buildStudentScopeWhere(
  schoolId: string,
  scope: DataScopeConfig,
  actor: ActorScopeContext,
  academicYearId?: string | null,
): Record<string, unknown> {
  if (scope.level === "SCHOOL") {
    return { schoolId };
  }

  if (scope.level === "OWN") {
    const ids = new Set<string>();
    if (actor.ownStudentId) ids.add(actor.ownStudentId);
    for (const id of actor.linkedStudentIds ?? []) ids.add(id);
    return { schoolId, id: { in: Array.from(ids) } };
  }

  if (scope.level === "CLASS") {
    const classIds = scope.classIds ?? [];
    if (classIds.length === 0) return { schoolId, id: { in: [] } };
    return {
      schoolId,
      enrollments: {
        some: {
          schoolId,
          active: true,
          ...(academicYearId ? { academicYearId } : {}),
          classId: { in: classIds },
        },
      },
    };
  }

  if (scope.level === "SECTION") {
    const sectionIds = scope.sectionIds ?? [];
    if (sectionIds.length === 0) return { schoolId, id: { in: [] } };
    return {
      schoolId,
      enrollments: {
        some: {
          schoolId,
          active: true,
          ...(academicYearId ? { academicYearId } : {}),
          sectionId: { in: sectionIds },
        },
      },
    };
  }

  // ASSIGNED
  const assignments = (actor.teacherAssignments ?? []).filter(
    (a) => !academicYearId || a.academicYearId === academicYearId,
  );
  if (assignments.length === 0) return { schoolId, id: { in: [] } };

  return {
    schoolId,
    enrollments: {
      some: {
        schoolId,
        active: true,
        OR: assignments.map((a) => ({
          academicYearId: a.academicYearId,
          classId: a.classId,
          sectionId: a.sectionId,
        })),
      },
    },
  };
}

/**
 * Database-query-level Prisma filter for class/section-scoped models
 * (StudentEnrollment, AttendanceSession, ExamSchedule, Homework, LmsCourse).
 */
export function buildClassSectionScopeWhere(
  schoolId: string,
  scope: DataScopeConfig,
  actor: ActorScopeContext,
  academicYearId?: string | null,
): Record<string, unknown> {
  if (scope.level === "SCHOOL") {
    return { schoolId };
  }

  if (scope.level === "OWN") {
    const ids = new Set<string>();
    if (actor.ownStudentId) ids.add(actor.ownStudentId);
    for (const id of actor.linkedStudentIds ?? []) ids.add(id);
    return { schoolId, studentId: { in: Array.from(ids) } };
  }

  if (scope.level === "CLASS") {
    const classIds = scope.classIds ?? [];
    return { schoolId, classId: { in: classIds } };
  }

  if (scope.level === "SECTION") {
    const sectionIds = scope.sectionIds ?? [];
    return { schoolId, sectionId: { in: sectionIds } };
  }

  // ASSIGNED
  const assignments = (actor.teacherAssignments ?? []).filter(
    (a) => !academicYearId || a.academicYearId === academicYearId,
  );
  if (assignments.length === 0) {
    return { schoolId, id: { in: [] } };
  }
  return {
    schoolId,
    OR: assignments.map((a) => ({
      classId: a.classId,
      sectionId: a.sectionId,
    })),
  };
}
