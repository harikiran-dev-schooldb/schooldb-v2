import type { Permission } from "../access-control.ts";
import type { RouteAccessConfig } from "../route-access.ts";
import type {
  StaffAccessLevel,
  StaffPermissionModule,
} from "../staff-permissions.ts";
import type {
  TeacherAccessFeature,
  TeacherAccessSettings,
} from "../teacher-access.ts";
import type {
  ActionPermissionKey,
  ActionResource,
  GranularAction,
} from "./actions.ts";
import type {
  ActorScopeContext,
  DataScopeConfig,
  DataScopeTarget,
} from "./scopes.ts";

export const BASE_ROLES = [
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
  "PARENT",
  "STUDENT",
] as const;

export type BaseRole = (typeof BASE_ROLES)[number];

export type AuthorizationScopeType =
  | "PLATFORM"
  | "SCHOOL"
  | "DEPARTMENT"
  | "ASSIGNED_CLASSES"
  | "ASSIGNED_SECTIONS"
  | "ASSIGNED_SUBJECTS"
  | "ASSIGNED_STUDENTS"
  | "LINKED_CHILDREN"
  | "SELF";

export type ActorPermissionTemplate = {
  id: string;
  name: string;
  baseRole: string;
  isActive: boolean;
  modulePermissions: readonly string[];
  actionPermissions: readonly string[];
  defaultScope?: unknown;
};

export type AuthorizationActor = {
  userId: string;
  isUserActive?: boolean;
  membershipId: string;
  isMembershipActive: boolean;
  schoolId: string;
  role: string;
  designation?: string | null;
  designationId?: string | null;
  permissionTemplateId?: string | null;
  permissionTemplate?: ActorPermissionTemplate | null;
  isPrivacyAuthority?: boolean;
  authorizationVersion?: number;
  customPermissionsEnabled: boolean;
  permissions: readonly string[];
  actionPermissions?: readonly string[];
  dataScope?: unknown;
  school: RouteAccessConfig;
  teacherAccess?: TeacherAccessSettings | null;
};

export type AuthorizationResource = {
  schoolId?: string | null;
  ownerUserId?: string | null;
  studentId?: string | null;
  classId?: string | null;
  sectionId?: string | null;
  subjectId?: string | null;
  academicYearId?: string | null;
};

export type DelegatedModulePolicy = {
  modules: readonly StaffPermissionModule[];
  required: Exclude<StaffAccessLevel, "NONE">;
  delegable?: boolean;
};

export type AuthorizationScopeCheck = {
  type: AuthorizationScopeType;
  satisfied: boolean;
};

export type GranularActionRequirement = {
  resource: ActionResource;
  action: GranularAction;
};

export type EffectivePermissionSource =
  | "ADMIN_ROLE"
  | "SELF_SERVICE_ROLE"
  | "STAFF_OVERRIDE"
  | "PERMISSION_TEMPLATE"
  | "BASE_ROLE";

export type EffectivePermissions = {
  source: EffectivePermissionSource;
  baseRole: string;
  templateId: string | null;
  templateName: string | null;
  modulePermissions: string[];
  actionPermissions: ActionPermissionKey[];
  dataScope: DataScopeConfig;
  isPrivacyAuthority: boolean;
};

export type AuthorizationRequest = {
  actor: AuthorizationActor | null;
  expectedAuthorizationVersion?: number;
  resource?: AuthorizationResource;
  /**
   * Explicitly authorizes a SUPER_ADMIN platform workflow to operate across
   * tenant boundaries. Never implicitly enabled.
   */
  allowPlatformCrossTenant?: boolean;
  /**
   * Strict role restriction that can NEVER be overridden by custom module
   * permissions, permission templates, or URL-prefix rules.
   */
  strictRoles?: readonly string[];
  /**
   * Operational role allowlist that may be satisfied by explicitly delegated
   * custom module permissions or permission templates when `delegable` is true.
   */
  allowedRoles?: readonly string[];
  /**
   * Legacy permission check from `src/lib/access-control.ts`.
   */
  permission?: Permission;
  /**
   * Granular resource + action check (deny-by-default for unknown resources/actions).
   */
  action?: GranularActionRequirement;
  /**
   * Whether custom module permissions / templates are permitted to satisfy
   * `allowedRoles` or `permission` for this operation. Defaults to false (deny-by-default).
   */
  delegable?: boolean;
  /**
   * Module policy resolved for the current operation or request.
   */
  modulePolicy?: DelegatedModulePolicy | null;
  /**
   * Privacy authority requirements (evaluated strictly; never overridable by
   * designations, templates, or custom module/action permissions).
   */
  requirePrivacyManager?: boolean;
  requireVaultOwner?: boolean;
  /**
   * Teacher feature switches required when actor.role === "TEACHER".
   */
  teacherFeature?: TeacherAccessFeature;
  teacherAnyFeatures?: readonly TeacherAccessFeature[];
  /**
   * Verified resource-level data scope check (e.g. teacher assignment, linked
   * child, or self-only ownership).
   */
  scopeCheck?: AuthorizationScopeCheck;
  /**
   * Data scope target evaluated against the actor's effective DataScopeConfig.
   */
  dataScopeTarget?: DataScopeTarget;
  actorScopeContext?: ActorScopeContext;
  /**
   * Explicit action-level security restriction that overrides any grant.
   */
  actionRestricted?: boolean;
  /**
   * Whether an operational (staff) role is required.
   */
  requireOperationalRole?: boolean;
};

export type AuthorizationDenialReason =
  | "DENIED_UNAUTHENTICATED"
  | "DENIED_INACTIVE_USER"
  | "DENIED_INVALID_MEMBERSHIP"
  | "DENIED_STALE_AUTHORIZATION"
  | "DENIED_CROSS_TENANT"
  | "DENIED_NON_OPERATIONAL_ROLE"
  | "DENIED_STRICT_ROLE"
  | "DENIED_PRIVACY_AUTHORITY"
  | "DENIED_MODULE_DISABLED"
  | "DENIED_ROLE_OR_PERMISSION"
  | "DENIED_GRANULAR_ACTION"
  | "DENIED_TEACHER_FEATURE"
  | "DENIED_DATA_SCOPE"
  | "DENIED_ACTION_RESTRICTED"
  | "DENIED_UNKNOWN_POLICY";

export type AuthorizationDecision =
  | {
      allowed: true;
      reason: "ALLOWED";
      source:
        | "STRICT_ROLE"
        | "PRIVACY_AUTHORITY"
        | "BASE_ROLE"
        | "LEGACY_PERMISSION"
        | "DELEGATED_MODULE_PERMISSION"
        | "GRANULAR_ACTION"
        | "OPERATIONAL_TENANT";
      layer: number;
    }
  | {
      allowed: false;
      reason: AuthorizationDenialReason;
      layer: number;
      status: 401 | 403;
      message: string;
    };
