import {
  parseStaffPermission,
  type StaffAccessLevel,
  type StaffPermissionModule,
} from "../staff-permissions.ts";

export const GRANULAR_ACTIONS = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "APPROVE",
  "REJECT",
  "EXPORT",
  "IMPORT",
  "ASSIGN",
  "LOCK",
  "UNLOCK",
  "PUBLISH",
  "ARCHIVE",
] as const;

export type GranularAction = (typeof GRANULAR_ACTIONS)[number];

export const ACTION_RESOURCES = [
  "STUDENTS",
  "STUDENT_RECORDS",
  "STUDENT_IDS",
  "CERTIFICATES",
  "ADMISSIONS",
  "ATTENDANCE",
  "LEARNING",
  "FEES",
  "TIMETABLE",
  "ACADEMICS",
  "EXAMS",
  "REPORTS",
  "STAFF",
  "FRONT_OFFICE",
  "INVENTORY",
  "LIBRARY",
  "TRANSPORT",
  "CALENDAR",
  "COMMUNICATION",
  "SUPPORT",
] as const;

export type ActionResource = (typeof ACTION_RESOURCES)[number];

export type ActionPermissionKey = `${ActionResource}:${GranularAction}`;

/**
 * Valid granular actions per resource.
 *
 * Phase 4 explicitly excludes Phase 5 financial approval workflows (no FEES:APPROVE
 * or FEES:REJECT workflow grants here) and never includes Privacy Authority /
 * Contact Vault / Encryption Key actions, which remain strictly non-delegable.
 */
export const VALID_RESOURCE_ACTIONS: Record<ActionResource, readonly GranularAction[]> = {
  STUDENTS: ["VIEW", "CREATE", "UPDATE", "DELETE", "EXPORT", "IMPORT", "ARCHIVE"],
  STUDENT_RECORDS: ["VIEW", "CREATE", "UPDATE", "DELETE", "EXPORT", "ARCHIVE"],
  STUDENT_IDS: ["VIEW", "CREATE", "UPDATE", "EXPORT"],
  CERTIFICATES: ["VIEW", "CREATE", "UPDATE", "ARCHIVE", "EXPORT"],
  ADMISSIONS: ["VIEW", "CREATE", "UPDATE", "APPROVE", "REJECT", "EXPORT", "ARCHIVE"],
  ATTENDANCE: ["VIEW", "CREATE", "UPDATE", "LOCK", "UNLOCK", "EXPORT"],
  LEARNING: ["VIEW", "CREATE", "UPDATE", "DELETE", "PUBLISH", "ARCHIVE"],
  FEES: ["VIEW", "CREATE", "UPDATE", "EXPORT"],
  TIMETABLE: ["VIEW", "CREATE", "UPDATE", "DELETE", "ASSIGN", "PUBLISH"],
  ACADEMICS: ["VIEW", "CREATE", "UPDATE", "DELETE", "ASSIGN", "PUBLISH", "ARCHIVE"],
  EXAMS: ["VIEW", "CREATE", "UPDATE", "DELETE", "LOCK", "UNLOCK", "PUBLISH", "EXPORT"],
  REPORTS: ["VIEW", "CREATE", "EXPORT"],
  STAFF: ["VIEW", "CREATE", "UPDATE", "ASSIGN", "ARCHIVE"],
  FRONT_OFFICE: ["VIEW", "CREATE", "UPDATE", "ARCHIVE", "EXPORT"],
  INVENTORY: ["VIEW", "CREATE", "UPDATE", "DELETE", "ASSIGN", "EXPORT", "ARCHIVE"],
  LIBRARY: ["VIEW", "CREATE", "UPDATE", "DELETE", "ASSIGN", "EXPORT", "ARCHIVE"],
  TRANSPORT: ["VIEW", "CREATE", "UPDATE", "DELETE", "ASSIGN", "EXPORT", "ARCHIVE"],
  CALENDAR: ["VIEW", "CREATE", "UPDATE", "DELETE", "PUBLISH", "ARCHIVE"],
  COMMUNICATION: ["VIEW", "CREATE", "UPDATE", "PUBLISH", "ARCHIVE"],
  SUPPORT: ["VIEW", "CREATE", "UPDATE", "ASSIGN", "ARCHIVE"],
};

export const RESOURCE_TO_MODULE: Record<ActionResource, StaffPermissionModule> = {
  STUDENTS: "STUDENTS",
  STUDENT_RECORDS: "STUDENT_RECORDS",
  STUDENT_IDS: "STUDENT_IDS",
  CERTIFICATES: "CERTIFICATES",
  ADMISSIONS: "ADMISSIONS",
  ATTENDANCE: "ATTENDANCE",
  LEARNING: "LEARNING",
  FEES: "FEES",
  TIMETABLE: "TIMETABLE",
  ACADEMICS: "ACADEMICS",
  EXAMS: "ACADEMICS",
  REPORTS: "REPORTS",
  STAFF: "STAFF",
  FRONT_OFFICE: "FRONT_OFFICE",
  INVENTORY: "INVENTORY",
  LIBRARY: "LIBRARY",
  TRANSPORT: "TRANSPORT",
  CALENDAR: "CALENDAR",
  COMMUNICATION: "COMMUNICATION",
  SUPPORT: "SUPPORT",
};

const VALID_RESOURCE_SET = new Set<string>(ACTION_RESOURCES);
const VALID_ACTION_SET = new Set<string>(GRANULAR_ACTIONS);

const VALID_ACTION_KEYS = new Set<string>(
  ACTION_RESOURCES.flatMap((resource) =>
    VALID_RESOURCE_ACTIONS[resource].map((action) => `${resource}:${action}`),
  ),
);

export function isValidActionResource(value: string): value is ActionResource {
  return VALID_RESOURCE_SET.has(value);
}

export function isValidGranularAction(value: string): value is GranularAction {
  return VALID_ACTION_SET.has(value);
}

export function isValidResourceAction(
  resource: string,
  action: string,
): boolean {
  if (!isValidActionResource(resource) || !isValidGranularAction(action)) {
    return false;
  }
  return VALID_RESOURCE_ACTIONS[resource].includes(action);
}

export function encodeActionPermission(
  resource: ActionResource,
  action: GranularAction,
): ActionPermissionKey {
  if (!isValidResourceAction(resource, action)) {
    throw new Error(`Invalid action permission ${resource}:${action}`);
  }
  return `${resource}:${action}`;
}

export function parseActionPermission(
  value: string,
): { resource: ActionResource; action: GranularAction } | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toUpperCase();
  const [resource, action, ...rest] = trimmed.split(":");
  if (!resource || !action || rest.length > 0) return null;
  if (!isValidResourceAction(resource, action)) return null;
  return {
    resource: resource as ActionResource,
    action: action as GranularAction,
  };
}

export function normalizeActionPermissions(
  values: readonly string[] | null | undefined,
): ActionPermissionKey[] {
  if (!values || values.length === 0) return [];
  const valid = new Set<ActionPermissionKey>();
  for (const raw of values) {
    const parsed = parseActionPermission(raw);
    if (parsed) {
      valid.add(`${parsed.resource}:${parsed.action}`);
    }
  }
  return Array.from(valid).sort();
}

export function isKnownActionPermissionKey(value: string): value is ActionPermissionKey {
  return VALID_ACTION_KEYS.has(value);
}

/**
 * Backward-compatible derivation of granular action permissions from legacy
 * module-level permissions (`MODULE:VIEW` / `MODULE:MANAGE`).
 */
export function deriveActionPermissionsFromModules(
  modulePermissions: readonly string[] | null | undefined,
): ActionPermissionKey[] {
  if (!modulePermissions || modulePermissions.length === 0) return [];
  const levelByModule = new Map<StaffPermissionModule, Exclude<StaffAccessLevel, "NONE">>();

  for (const raw of modulePermissions) {
    const parsed = parseStaffPermission(raw);
    if (!parsed) continue;
    const existing = levelByModule.get(parsed.module);
    if (!existing || parsed.level === "MANAGE") {
      levelByModule.set(parsed.module, parsed.level);
    }
  }

  const derived = new Set<ActionPermissionKey>();
  for (const resource of ACTION_RESOURCES) {
    const mod = RESOURCE_TO_MODULE[resource];
    const level = levelByModule.get(mod);
    if (!level) continue;
    if (level === "VIEW") {
      if (VALID_RESOURCE_ACTIONS[resource].includes("VIEW")) {
        derived.add(`${resource}:VIEW`);
      }
    } else if (level === "MANAGE") {
      for (const action of VALID_RESOURCE_ACTIONS[resource]) {
        derived.add(`${resource}:${action}`);
      }
    }
  }

  return Array.from(derived).sort();
}

export function getAllOperationalActionPermissions(): ActionPermissionKey[] {
  return Array.from(VALID_ACTION_KEYS).sort() as ActionPermissionKey[];
}
