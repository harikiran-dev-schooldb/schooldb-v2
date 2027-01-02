import {
  deriveActionPermissionsFromModules,
  normalizeActionPermissions,
  type ActionPermissionKey,
} from "../../lib/authorization/actions.ts";
import {
  didScopeNarrow,
  getDefaultDataScopeForRole,
  isScopeWithinCeiling,
  normalizeDataScope,
  type DataScopeConfig,
} from "../../lib/authorization/scopes.ts";
import {
  getDefaultStaffPermissions,
  normalizeStaffPermissions,
} from "../../lib/staff-permissions.ts";

export const ASSIGNABLE_STAFF_ROLES = [
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
] as const;

export type AssignableStaffRole = (typeof ASSIGNABLE_STAFF_ROLES)[number];

const ASSIGNABLE_ROLE_SET = new Set<string>(ASSIGNABLE_STAFF_ROLES);

export function isAssignableStaffRole(role: string): role is AssignableStaffRole {
  return ASSIGNABLE_ROLE_SET.has(role);
}

export function normalizeDirectoryName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 80);
}

export function normalizeDirectoryKey(name: string): string {
  return normalizeDirectoryName(name).toLowerCase();
}

export type DefaultDesignationSpec = {
  name: string;
  description: string;
  baseRole: AssignableStaffRole;
  defaultTemplateName?: string;
};

export const DEFAULT_SCHOOL_DESIGNATIONS: readonly DefaultDesignationSpec[] = [
  {
    name: "Principal",
    description: "Head of school administration (display designation; Privacy Authority is assigned separately)",
    baseRole: "SCHOOL_ADMIN",
  },
  {
    name: "Vice Principal",
    description: "Deputy school administrator supporting academic and operational management",
    baseRole: "SCHOOL_ADMIN",
  },
  {
    name: "Director",
    description: "Executive school director",
    baseRole: "SCHOOL_ADMIN",
  },
  {
    name: "Academic Coordinator",
    description: "Coordinates curriculum, classes, timetables, and assessments",
    baseRole: "TEACHER",
    defaultTemplateName: "Academic Coordinator",
  },
  {
    name: "Head of Department",
    description: "Leads subject teaching team and academic standards",
    baseRole: "TEACHER",
    defaultTemplateName: "Academic Coordinator",
  },
  {
    name: "Examination Officer",
    description: "Manages exam schedules, marks verification, and academic reports",
    baseRole: "TEACHER",
    defaultTemplateName: "Examination Officer",
  },
  {
    name: "Class Teacher",
    description: "Primary homeroom teacher for assigned classes and sections",
    baseRole: "TEACHER",
    defaultTemplateName: "Standard Teacher",
  },
  {
    name: "Admissions Officer",
    description: "Manages admission enquiries, applications, and onboarding",
    baseRole: "RECEPTIONIST",
    defaultTemplateName: "Admissions Officer",
  },
  {
    name: "Finance Manager",
    description: "Oversees fee collections, receipts, payroll, and school expenses",
    baseRole: "ACCOUNTANT",
    defaultTemplateName: "Finance Manager",
  },
  {
    name: "Librarian",
    description: "Manages library catalogue, book copies, and lending",
    baseRole: "RECEPTIONIST",
    defaultTemplateName: "Librarian",
  },
  {
    name: "Transport Manager",
    description: "Manages school vehicles, routes, stops, and student transport",
    baseRole: "RECEPTIONIST",
    defaultTemplateName: "Transport Manager",
  },
  {
    name: "HR Manager",
    description: "Manages staff attendance, leave requests, and payroll records",
    baseRole: "ACCOUNTANT",
    defaultTemplateName: "HR Manager",
  },
  {
    name: "Inventory Manager",
    description: "Manages school assets, stock levels, and inventory movements",
    baseRole: "ACCOUNTANT",
    defaultTemplateName: "Inventory Manager",
  },
];

export type DefaultTemplateSpec = {
  name: string;
  description: string;
  baseRole: AssignableStaffRole;
  modulePermissions: readonly string[];
  actionPermissions?: readonly ActionPermissionKey[];
  defaultScope: DataScopeConfig;
};

export const DEFAULT_PERMISSION_TEMPLATES: readonly DefaultTemplateSpec[] = [
  {
    name: "Standard Teacher",
    description: "Default teacher access for assigned classes, attendance, learning, and timetable",
    baseRole: "TEACHER",
    modulePermissions: getDefaultStaffPermissions("TEACHER"),
    defaultScope: { level: "ASSIGNED" },
  },
  {
    name: "Standard Accountant",
    description: "Default accountant access for fees, staff payroll, and inventory",
    baseRole: "ACCOUNTANT",
    modulePermissions: getDefaultStaffPermissions("ACCOUNTANT"),
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Standard Receptionist",
    description: "Default front-office access for students, admissions, and visitor desks",
    baseRole: "RECEPTIONIST",
    modulePermissions: getDefaultStaffPermissions("RECEPTIONIST"),
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Academic Coordinator",
    description: "Extended academic oversight across classes, timetable, learning, and reports",
    baseRole: "TEACHER",
    modulePermissions: [
      "DASHBOARD:VIEW",
      "STUDENTS:VIEW",
      "ATTENDANCE:MANAGE",
      "LEARNING:MANAGE",
      "TIMETABLE:MANAGE",
      "ACADEMICS:VIEW",
      "REPORTS:VIEW",
      "CALENDAR:VIEW",
      "COMMUNICATION:MANAGE",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Examination Officer",
    description: "Focused access for exam scheduling, marks, results publishing, and academic reports",
    baseRole: "TEACHER",
    modulePermissions: [
      "STUDENTS:VIEW",
      "LEARNING:MANAGE",
      "ACADEMICS:VIEW",
      "REPORTS:VIEW",
    ],
    actionPermissions: [
      "STUDENTS:VIEW",
      "EXAMS:VIEW",
      "EXAMS:CREATE",
      "EXAMS:UPDATE",
      "EXAMS:LOCK",
      "EXAMS:PUBLISH",
      "EXAMS:EXPORT",
      "LEARNING:VIEW",
      "REPORTS:VIEW",
      "REPORTS:EXPORT",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Admissions Officer",
    description: "Admissions intake, application review, and student onboarding",
    baseRole: "RECEPTIONIST",
    modulePermissions: [
      "DASHBOARD:VIEW",
      "STUDENTS:MANAGE",
      "STUDENT_RECORDS:VIEW",
      "ADMISSIONS:MANAGE",
      "FRONT_OFFICE:VIEW",
      "COMMUNICATION:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Finance Manager",
    description: "Fee collection, receipts, reports, and school accounts management",
    baseRole: "ACCOUNTANT",
    modulePermissions: [
      "DASHBOARD:VIEW",
      "STUDENTS:VIEW",
      "FEES:MANAGE",
      "REPORTS:VIEW",
      "STAFF:VIEW",
      "INVENTORY:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Librarian",
    description: "School library catalogue, copy tracking, and circulation management",
    baseRole: "RECEPTIONIST",
    modulePermissions: [
      "STUDENTS:VIEW",
      "LIBRARY:MANAGE",
      "SUPPORT:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Transport Manager",
    description: "Vehicles, routes, stops, and student transport assignments",
    baseRole: "RECEPTIONIST",
    modulePermissions: [
      "STUDENTS:VIEW",
      "TRANSPORT:MANAGE",
      "SUPPORT:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "HR Manager",
    description: "Staff attendance, leave requests, and payroll preparation",
    baseRole: "ACCOUNTANT",
    modulePermissions: [
      "DASHBOARD:VIEW",
      "STAFF:MANAGE",
      "CALENDAR:VIEW",
      "REPORTS:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
  {
    name: "Inventory Manager",
    description: "Asset register, stock movements, and maintenance coordination",
    baseRole: "ACCOUNTANT",
    modulePermissions: [
      "INVENTORY:MANAGE",
      "FRONT_OFFICE:VIEW",
      "REPORTS:VIEW",
    ],
    defaultScope: { level: "SCHOOL" },
  },
];

export type PermissionSetSnapshot = {
  modulePermissions: readonly string[];
  actionPermissions: readonly string[];
  dataScope: DataScopeConfig;
};

/**
 * Checks whether `candidate` stays within `actorCeiling` (prevents privilege escalation).
 */
export function validateDelegationBoundary(
  actorCeiling: PermissionSetSnapshot & { role: string },
  candidate: PermissionSetSnapshot,
): { allowed: true } | { allowed: false; reason: string } {
  if (actorCeiling.role === "SUPER_ADMIN" || actorCeiling.role === "SCHOOL_ADMIN") {
    return { allowed: true };
  }

  const ceilingModules = new Map<string, "VIEW" | "MANAGE">();
  for (const entry of normalizeStaffPermissions(actorCeiling.modulePermissions)) {
    const [mod, level] = entry.split(":");
    ceilingModules.set(mod, level as "VIEW" | "MANAGE");
  }

  for (const entry of normalizeStaffPermissions(candidate.modulePermissions)) {
    const [mod, level] = entry.split(":");
    const allowedLevel = ceilingModules.get(mod);
    if (!allowedLevel || (level === "MANAGE" && allowedLevel !== "MANAGE")) {
      return {
        allowed: false,
        reason: `Cannot delegate ${entry} because it exceeds your own module access.`,
      };
    }
  }

  const ceilingActions = new Set(
    actorCeiling.actionPermissions.length > 0
      ? normalizeActionPermissions(actorCeiling.actionPermissions)
      : deriveActionPermissionsFromModules(actorCeiling.modulePermissions),
  );
  const candidateActions =
    candidate.actionPermissions.length > 0
      ? normalizeActionPermissions(candidate.actionPermissions)
      : deriveActionPermissionsFromModules(candidate.modulePermissions);

  for (const action of candidateActions) {
    if (!ceilingActions.has(action)) {
      return {
        allowed: false,
        reason: `Cannot delegate action ${action} because it exceeds your own permissions.`,
      };
    }
  }

  if (!isScopeWithinCeiling(candidate.dataScope, actorCeiling.dataScope)) {
    return {
      allowed: false,
      reason: `Cannot delegate data scope ${candidate.dataScope.level} broader than your own scope (${actorCeiling.dataScope.level}).`,
    };
  }

  return { allowed: true };
}

/**
 * Returns true if any module permission, granular action, or data scope was
 * narrowed or removed between `previous` and `next`.
 */
export function didPermissionsNarrow(
  previous: PermissionSetSnapshot,
  next: PermissionSetSnapshot,
): boolean {
  const nextModules = new Map<string, "VIEW" | "MANAGE">();
  for (const entry of normalizeStaffPermissions(next.modulePermissions)) {
    const [mod, level] = entry.split(":");
    nextModules.set(mod, level as "VIEW" | "MANAGE");
  }

  for (const entry of normalizeStaffPermissions(previous.modulePermissions)) {
    const [mod, level] = entry.split(":");
    const newLevel = nextModules.get(mod);
    if (!newLevel || (level === "MANAGE" && newLevel !== "MANAGE")) {
      return true;
    }
  }

  const prevActions =
    previous.actionPermissions.length > 0
      ? normalizeActionPermissions(previous.actionPermissions)
      : deriveActionPermissionsFromModules(previous.modulePermissions);
  const nextActions = new Set(
    next.actionPermissions.length > 0
      ? normalizeActionPermissions(next.actionPermissions)
      : deriveActionPermissionsFromModules(next.modulePermissions),
  );
  for (const action of prevActions) {
    if (!nextActions.has(action)) {
      return true;
    }
  }

  return didScopeNarrow(previous.dataScope, next.dataScope);
}

export function resolveSafeDataScope(raw: unknown, role: string): DataScopeConfig {
  return normalizeDataScope(raw) ?? getDefaultDataScopeForRole(role);
}
