export const COMMUNICATION_PERMISSIONS = [
  "VIEW_COMMUNICATIONS",
  "SEND_COMMUNICATIONS",
  "SEND_BULK_COMMUNICATIONS",
  "MANAGE_COMMUNICATION_TEMPLATES",
  "MANAGE_COMMUNICATION_AUTOMATIONS",
  "MANAGE_COMMUNICATION_PROVIDERS",
  "APPROVE_COMMUNICATIONS",
  "VIEW_COMMUNICATION_ANALYTICS",
  "MANAGE_COMMUNICATION_PRIVACY",
  "MANAGE_SUPPORT_INBOX",
] as const;

export type CommunicationPermission =
  (typeof COMMUNICATION_PERMISSIONS)[number];

export type CommunicationActorLike = {
  role: string;
  designation?: string | null;
  customPermissionsEnabled?: boolean;
  permissions?: readonly string[];
};

const ROLE_DEFAULT_GRANTS: Record<string, readonly CommunicationPermission[]> = {
  SUPER_ADMIN: COMMUNICATION_PERMISSIONS,
  SCHOOL_ADMIN: [
    "VIEW_COMMUNICATIONS",
    "SEND_COMMUNICATIONS",
    "SEND_BULK_COMMUNICATIONS",
    "MANAGE_COMMUNICATION_TEMPLATES",
    "MANAGE_COMMUNICATION_AUTOMATIONS",
    "APPROVE_COMMUNICATIONS",
    "VIEW_COMMUNICATION_ANALYTICS",
    "MANAGE_SUPPORT_INBOX",
  ],
  TEACHER: ["VIEW_COMMUNICATIONS", "SEND_COMMUNICATIONS"],
  ACCOUNTANT: ["VIEW_COMMUNICATIONS", "SEND_COMMUNICATIONS"],
  RECEPTIONIST: ["VIEW_COMMUNICATIONS", "SEND_COMMUNICATIONS", "MANAGE_SUPPORT_INBOX"],
  PARENT: [],
  STUDENT: [],
};

function isPrincipal(designation?: string | null) {
  return (designation ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase() === "PRINCIPAL";
}

export function hasCommunicationPermission(
  actor: CommunicationActorLike,
  permission: CommunicationPermission,
): boolean {
  if (actor.role === "SUPER_ADMIN") return true;

  // Privacy governance always requires SUPER_ADMIN or designated PRINCIPAL.
  if (permission === "MANAGE_COMMUNICATION_PRIVACY") {
    return actor.role === "SCHOOL_ADMIN" && isPrincipal(actor.designation);
  }

  // Global/school provider secrets and transport credentials are SUPER_ADMIN-only
  // unless explicitly granted through a dedicated future workflow.
  if (permission === "MANAGE_COMMUNICATION_PROVIDERS") {
    return false;
  }

  const defaults = ROLE_DEFAULT_GRANTS[actor.role] ?? [];
  if (defaults.includes(permission)) return true;

  if (actor.customPermissionsEnabled && Array.isArray(actor.permissions)) {
    if (actor.permissions.includes(`COMM:${permission}`)) return true;

    const hasCommManage = actor.permissions.includes("COMMUNICATION:MANAGE");
    const hasCommView = actor.permissions.includes("COMMUNICATION:VIEW");
    const hasSupportManage = actor.permissions.includes("SUPPORT:MANAGE");

    if (permission === "VIEW_COMMUNICATIONS" && (hasCommView || hasCommManage)) {
      return true;
    }
    if (
      permission === "SEND_COMMUNICATIONS" &&
      hasCommManage
    ) {
      return true;
    }
    if (permission === "MANAGE_SUPPORT_INBOX" && hasSupportManage) {
      return true;
    }
  }

  return false;
}

export function listCommunicationPermissions(
  actor: CommunicationActorLike,
): CommunicationPermission[] {
  return COMMUNICATION_PERMISSIONS.filter((permission) =>
    hasCommunicationPermission(actor, permission),
  );
}
