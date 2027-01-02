import {
  hasPermission,
  isOperationalRole,
  PERMISSIONS,
  type Permission,
} from "../access-control.ts";
import {
  getDefaultStaffPermissions,
  hasModuleAccess,
  isModuleEnabledForSchool,
  normalizeStaffPermissions,
  parseStaffPermission,
  STAFF_PERMISSION_MODULES,
} from "../staff-permissions.ts";
import { hasTeacherAccess } from "../teacher-access.ts";
import {
  canManageSchoolPrivacy,
  canOwnSchoolVault,
} from "../../features/privacy/privacy-policy-core.ts";
import {
  deriveActionPermissionsFromModules,
  getAllOperationalActionPermissions,
  isValidResourceAction,
  normalizeActionPermissions,
  RESOURCE_TO_MODULE,
} from "./actions.ts";
import {
  getDefaultDataScopeForRole,
  isResourceInDataScope,
  normalizeDataScope,
} from "./scopes.ts";
import {
  BASE_ROLES,
  type AuthorizationActor,
  type AuthorizationDecision,
  type AuthorizationRequest,
  type EffectivePermissions,
} from "./types.ts";

const VALID_BASE_ROLES = new Set<string>(BASE_ROLES);

const NON_DELEGABLE_PERMISSIONS = new Set<Permission>([
  PERMISSIONS.MANAGE_SCHOOL_PRIVACY,
  PERMISSIONS.STUDENT_PRIVATE_READ,
]);

function deny(
  reason: Extract<AuthorizationDecision, { allowed: false }>["reason"],
  layer: number,
  status: 401 | 403,
  message: string,
): AuthorizationDecision {
  return { allowed: false, reason, layer, status, message };
}

function filterEnabledModulePermissions(
  school: AuthorizationActor["school"],
  permissions: readonly string[],
): string[] {
  return normalizeStaffPermissions(permissions).filter((entry) => {
    const parsed = parseStaffPermission(entry);
    return parsed ? isModuleEnabledForSchool(school, parsed.module) : false;
  });
}

function filterEnabledActionPermissions(
  school: AuthorizationActor["school"],
  actions: readonly string[],
) {
  return normalizeActionPermissions(actions).filter((entry) => {
    const [resource] = entry.split(":");
    const mod = RESOURCE_TO_MODULE[resource as keyof typeof RESOURCE_TO_MODULE];
    return mod ? isModuleEnabledForSchool(school, mod) : false;
  });
}

/**
 * Resolves a membership's effective modules, granular actions, and data scope
 * following strict deterministic precedence:
 * 1. SUPER_ADMIN / SCHOOL_ADMIN -> full operational access (gated by school-enabled modules; Privacy Authority remains independent)
 * 2. PARENT / STUDENT -> strictly self-service isolated (OWN scope; never elevated by templates/overrides)
 * 3. Operational staff (TEACHER / ACCOUNTANT / RECEPTIONIST):
 *    - Explicit staff override (`customPermissionsEnabled = true`) overrides template/role defaults
 *    - Active `permissionTemplate` overrides base role defaults
 *    - Base role defaults otherwise
 *    - Intersected with school-enabled modules
 */
export function resolveEffectivePermissions(
  actor: Pick<
    AuthorizationActor,
    | "role"
    | "school"
    | "customPermissionsEnabled"
    | "permissions"
    | "actionPermissions"
    | "dataScope"
    | "permissionTemplate"
    | "isPrivacyAuthority"
  >,
): EffectivePermissions {
  const isPrivacyAuthority = Boolean(actor.isPrivacyAuthority);

  if (actor.role === "SUPER_ADMIN" || actor.role === "SCHOOL_ADMIN") {
    const allModules = STAFF_PERMISSION_MODULES.map((m) => `${m.key}:MANAGE`);
    return {
      source: "ADMIN_ROLE",
      baseRole: actor.role,
      templateId: actor.permissionTemplate?.id ?? null,
      templateName: actor.permissionTemplate?.name ?? null,
      modulePermissions: filterEnabledModulePermissions(actor.school, allModules),
      actionPermissions: filterEnabledActionPermissions(
        actor.school,
        getAllOperationalActionPermissions(),
      ),
      dataScope: { level: "SCHOOL" },
      isPrivacyAuthority,
    };
  }

  if (actor.role === "PARENT" || actor.role === "STUDENT") {
    return {
      source: "SELF_SERVICE_ROLE",
      baseRole: actor.role,
      templateId: null,
      templateName: null,
      modulePermissions: [],
      actionPermissions: [],
      dataScope: { level: "OWN" },
      isPrivacyAuthority: false,
    };
  }

  const assignedTemplate = actor.permissionTemplate ?? null;
  const activeTemplate =
    assignedTemplate && assignedTemplate.isActive ? assignedTemplate : null;
  const archivedTemplate =
    assignedTemplate && !assignedTemplate.isActive ? assignedTemplate : null;

  const baseRoleModules = getDefaultStaffPermissions(actor.role);
  const templateModules = activeTemplate
    ? normalizeStaffPermissions(activeTemplate.modulePermissions)
    : null;
  const staffOverrideModules = actor.customPermissionsEnabled
    ? normalizeStaffPermissions(actor.permissions)
    : null;

  // Least-privilege archival: archiving a restrictive template must NEVER expand
  // privileges back to broader base-role defaults, while archiving a broad template
  // revokes extra template grants down to base-role defaults.
  const intersectModulePermissions = (
    a: readonly string[],
    b: readonly string[],
  ): string[] => {
    const levelRank = { NONE: 0, VIEW: 1, MANAGE: 2 } as const;
    const toMap = (list: readonly string[]) => {
      const m = new Map<string, "NONE" | "VIEW" | "MANAGE">();
      for (const entry of normalizeStaffPermissions(list)) {
        const parsed = parseStaffPermission(entry);
        if (parsed) m.set(parsed.module, parsed.level);
      }
      return m;
    };
    const mapA = toMap(a);
    const mapB = toMap(b);
    const out: string[] = [];
    for (const [mod, lvlA] of mapA.entries()) {
      const lvlB = mapB.get(mod);
      if (!lvlB) continue;
      const minLvl = levelRank[lvlA] <= levelRank[lvlB] ? lvlA : lvlB;
      if (minLvl !== "NONE") out.push(`${mod}:${minLvl}`);
    }
    return normalizeStaffPermissions(out);
  };

  const archivedSafeModules = archivedTemplate
    ? intersectModulePermissions(
        baseRoleModules,
        normalizeStaffPermissions(archivedTemplate.modulePermissions),
      )
    : null;

  const effectiveRawModules =
    staffOverrideModules ?? templateModules ?? archivedSafeModules ?? baseRoleModules;
  const modulePermissions = filterEnabledModulePermissions(
    actor.school,
    effectiveRawModules,
  );

  // Granular actions: explicit staff override > explicit template actions > archived intersection > backward-compatible module derivation
  const staffExplicitActions =
    actor.customPermissionsEnabled &&
    actor.actionPermissions &&
    actor.actionPermissions.length > 0
      ? normalizeActionPermissions(actor.actionPermissions)
      : null;

  const templateExplicitActions =
    !actor.customPermissionsEnabled &&
    activeTemplate &&
    activeTemplate.actionPermissions.length > 0
      ? normalizeActionPermissions(activeTemplate.actionPermissions)
      : null;

  const archivedSafeActions =
    !actor.customPermissionsEnabled && archivedTemplate
      ? (() => {
          const baseActions = new Set(
            deriveActionPermissionsFromModules(baseRoleModules),
          );
          const tplActions =
            archivedTemplate.actionPermissions.length > 0
              ? normalizeActionPermissions(archivedTemplate.actionPermissions)
              : deriveActionPermissionsFromModules(
                  normalizeStaffPermissions(archivedTemplate.modulePermissions),
                );
          return tplActions.filter((a) => baseActions.has(a));
        })()
      : null;

  const rawActions =
    staffExplicitActions ??
    templateExplicitActions ??
    archivedSafeActions ??
    deriveActionPermissionsFromModules(modulePermissions);
  const actionPermissions = filterEnabledActionPermissions(
    actor.school,
    rawActions,
  );

  // Data scope: explicit staff override > template defaultScope > archived least-privilege scope > base role default scope
  const staffScope = normalizeDataScope(actor.dataScope);
  const baseScope = getDefaultDataScopeForRole(actor.role);
  const templateScope = activeTemplate
    ? normalizeDataScope(activeTemplate.defaultScope)
    : null;
  const archivedScope = archivedTemplate
    ? (() => {
        const tplScope = normalizeDataScope(archivedTemplate.defaultScope);
        if (!tplScope) return baseScope;
        const rank: Record<string, number> = {
          OWN: 1,
          SECTION: 2,
          CLASS: 3,
          ASSIGNED: 4,
          SCHOOL: 5,
        };
        return (rank[tplScope.level] ?? 0) <= (rank[baseScope.level] ?? 0)
          ? tplScope
          : baseScope;
      })()
    : null;
  const dataScope = staffScope ?? templateScope ?? archivedScope ?? baseScope;

  const source = actor.customPermissionsEnabled
    ? "STAFF_OVERRIDE"
    : activeTemplate
      ? "PERMISSION_TEMPLATE"
      : "BASE_ROLE";

  return {
    source,
    baseRole: actor.role,
    templateId: activeTemplate?.id ?? null,
    templateName: activeTemplate?.name ?? null,
    modulePermissions,
    actionPermissions,
    dataScope,
    isPrivacyAuthority,
  };
}

/**
 * Deterministic 10-step centralized authorization evaluator (deny-by-default).
 *
 * Precedence:
 * 1. Authenticated & active user
 * 2. Active school membership, valid base role & fresh authorizationVersion
 * 3. Tenant boundary (cross-tenant denied unless explicitly platform-authorized)
 * 4. Non-delegable strict role restrictions
 * 5. Privacy authority restrictions (strictly non-delegable; independent of designations/templates/actions)
 * 6. School-enabled modules (disabled modules cannot be bypassed)
 * 7. Operational role / legacy permission / template & override module permissions / granular action permissions
 * 8. Teacher feature switches & resource-level data scopes (OWN, ASSIGNED, CLASS, SECTION, SCHOOL)
 * 9. Action-specific explicit restrictions
 * 10. Unknown / unspecified policy -> deny by default
 */
export function evaluateAuthorization(
  request: AuthorizationRequest,
): AuthorizationDecision {
  const { actor } = request;

  // 1. Unauthenticated or inactive user
  if (!actor || !actor.userId) {
    return deny("DENIED_UNAUTHENTICATED", 1, 401, "Unauthorized");
  }
  if (actor.isUserActive === false) {
    return deny("DENIED_INACTIVE_USER", 1, 403, "User account is inactive");
  }

  // 2. Invalid or inactive school membership / unknown base role / stale authorizationVersion
  if (
    !actor.membershipId ||
    !actor.isMembershipActive ||
    !actor.schoolId ||
    !VALID_BASE_ROLES.has(actor.role)
  ) {
    return deny(
      "DENIED_INVALID_MEMBERSHIP",
      2,
      403,
      "No active membership for this school",
    );
  }
  if (
    request.expectedAuthorizationVersion !== undefined &&
    actor.authorizationVersion !== request.expectedAuthorizationVersion
  ) {
    return deny(
      "DENIED_STALE_AUTHORIZATION",
      2,
      401,
      "Your permissions have changed. Refresh your session and try again.",
    );
  }

  // 3. Tenant boundary
  if (
    request.resource?.schoolId &&
    request.resource.schoolId !== actor.schoolId &&
    !(request.allowPlatformCrossTenant && actor.role === "SUPER_ADMIN")
  ) {
    return deny(
      "DENIED_CROSS_TENANT",
      3,
      403,
      "Cross-school resource access is not permitted",
    );
  }

  if (request.requireOperationalRole && !isOperationalRole(actor.role)) {
    return deny(
      "DENIED_NON_OPERATIONAL_ROLE",
      4,
      403,
      "This role does not have access to the school operations workspace",
    );
  }

  // 4. Non-delegable strict role restrictions
  if (request.strictRoles && request.strictRoles.length > 0) {
    if (!request.strictRoles.includes(actor.role)) {
      return deny(
        "DENIED_STRICT_ROLE",
        4,
        403,
        "You do not have permission to perform this action",
      );
    }
  }

  // 5. Privacy authority restrictions (never overridable by designations, templates, or custom permissions)
  if (request.requireVaultOwner && !canOwnSchoolVault(actor)) {
    return deny(
      "DENIED_PRIVACY_AUTHORITY",
      5,
      403,
      "Only the school Contact Vault owner can perform this action",
    );
  }
  if (request.requirePrivacyManager && !canManageSchoolPrivacy(actor)) {
    return deny(
      "DENIED_PRIVACY_AUTHORITY",
      5,
      403,
      "Only an authorized privacy administrator can perform this action",
    );
  }

  const effective = resolveEffectivePermissions(actor);
  const effectiveActorForModules = {
    role: actor.role,
    customPermissionsEnabled:
      actor.customPermissionsEnabled || Boolean(effective.templateId),
    permissions: effective.modulePermissions,
    school: actor.school,
  };

  // 6. School-enabled modules & template/custom-permission module gating
  const modulePolicy = request.modulePolicy ?? null;
  let enabledModules = modulePolicy?.modules ?? [];
  if (modulePolicy && modulePolicy.modules.length > 0) {
    enabledModules = modulePolicy.modules.filter((module) =>
      isModuleEnabledForSchool(actor.school, module),
    );
    if (enabledModules.length === 0) {
      return deny(
        "DENIED_MODULE_DISABLED",
        6,
        403,
        "This module is not enabled for this school",
      );
    }

    if (
      effectiveActorForModules.customPermissionsEnabled &&
      !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) &&
      !enabledModules.some((module) =>
        hasModuleAccess(effectiveActorForModules, module, modulePolicy.required),
      )
    ) {
      return deny(
        "DENIED_ROLE_OR_PERMISSION",
        7,
        403,
        "You do not have access to this module",
      );
    }
  }

  // 7. Role / Legacy Permission / Delegated Module Permission / Granular Action
  let grantedSource:
    | "STRICT_ROLE"
    | "PRIVACY_AUTHORITY"
    | "BASE_ROLE"
    | "LEGACY_PERMISSION"
    | "DELEGATED_MODULE_PERMISSION"
    | "GRANULAR_ACTION"
    | "OPERATIONAL_TENANT"
    | null = null;

  if (request.strictRoles && request.strictRoles.length > 0) {
    grantedSource = "STRICT_ROLE";
  } else if (request.requireVaultOwner || request.requirePrivacyManager) {
    grantedSource = "PRIVACY_AUTHORITY";
  }

  const canDelegate =
    request.delegable === true &&
    modulePolicy !== null &&
    modulePolicy.delegable !== false &&
    effectiveActorForModules.customPermissionsEnabled &&
    enabledModules.some((module) =>
      hasModuleAccess(effectiveActorForModules, module, modulePolicy.required),
    );

  if (request.allowedRoles && request.allowedRoles.length > 0) {
    const isPlatformOnly =
      request.allowedRoles.length === 1 && request.allowedRoles[0] === "SUPER_ADMIN";
    if (request.allowedRoles.includes(actor.role)) {
      grantedSource = "BASE_ROLE";
    } else if (!isPlatformOnly && canDelegate) {
      grantedSource = "DELEGATED_MODULE_PERMISSION";
    } else {
      return deny(
        "DENIED_ROLE_OR_PERMISSION",
        7,
        403,
        "You do not have permission to perform this action",
      );
    }
  }

  if (request.permission) {
    const permissionDelegable = !NON_DELEGABLE_PERMISSIONS.has(request.permission);
    if (hasPermission(actor.role, request.permission)) {
      grantedSource = grantedSource ?? "LEGACY_PERMISSION";
    } else if (permissionDelegable && canDelegate) {
      grantedSource = "DELEGATED_MODULE_PERMISSION";
    } else {
      return deny(
        "DENIED_ROLE_OR_PERMISSION",
        7,
        403,
        "You do not have permission to access this resource",
      );
    }
  }

  if (request.action) {
    const { resource, action } = request.action;
    if (!isValidResourceAction(resource, action)) {
      return deny(
        "DENIED_GRANULAR_ACTION",
        7,
        403,
        "Unknown or unsupported resource action",
      );
    }
    const mod = RESOURCE_TO_MODULE[resource];
    if (!isModuleEnabledForSchool(actor.school, mod)) {
      return deny(
        "DENIED_MODULE_DISABLED",
        6,
        403,
        "This module is not enabled for this school",
      );
    }
    const requiredKey = `${resource}:${action}`;
    if (!effective.actionPermissions.includes(requiredKey as typeof effective.actionPermissions[number])) {
      return deny(
        "DENIED_GRANULAR_ACTION",
        7,
        403,
        `You do not have permission to ${action.toLowerCase()} ${resource.toLowerCase().replace(/_/g, " ")}`,
      );
    }
    grantedSource = grantedSource ?? "GRANULAR_ACTION";
  }

  if (!grantedSource && request.requireOperationalRole) {
    grantedSource = "OPERATIONAL_TENANT";
  }

  // 8. Teacher feature switches & resource-level data scopes
  if (actor.role === "TEACHER") {
    if (
      request.teacherFeature &&
      !hasTeacherAccess(actor.teacherAccess, request.teacherFeature)
    ) {
      return deny(
        "DENIED_TEACHER_FEATURE",
        8,
        403,
        "This teacher access has been disabled by the school administrator",
      );
    }
    if (
      request.teacherAnyFeatures &&
      request.teacherAnyFeatures.length > 0 &&
      !request.teacherAnyFeatures.some((feature) =>
        hasTeacherAccess(actor.teacherAccess, feature),
      )
    ) {
      return deny(
        "DENIED_TEACHER_FEATURE",
        8,
        403,
        "This teacher access has been disabled by the school administrator",
      );
    }
  }

  if (request.scopeCheck && !request.scopeCheck.satisfied) {
    return deny(
      "DENIED_DATA_SCOPE",
      8,
      403,
      "You do not have access to this resource within your assigned scope",
    );
  }

  if (request.dataScopeTarget) {
    const scopeContext = request.actorScopeContext ?? {
      userId: actor.userId,
      schoolId: actor.schoolId,
    };
    if (!isResourceInDataScope(effective.dataScope, scopeContext, request.dataScopeTarget)) {
      return deny(
        "DENIED_DATA_SCOPE",
        8,
        403,
        "You do not have access to this resource within your configured data scope",
      );
    }
  }

  // 9. Action-specific explicit restrictions (override any grant)
  if (request.actionRestricted) {
    return deny(
      "DENIED_ACTION_RESTRICTED",
      9,
      403,
      "This action is restricted by security policy",
    );
  }

  // 10. Deny-by-default for unknown or unspecified policies
  if (!grantedSource) {
    return deny(
      "DENIED_UNKNOWN_POLICY",
      10,
      403,
      "Authorization policy is not defined for this operation",
    );
  }

  return {
    allowed: true,
    reason: "ALLOWED",
    source: grantedSource,
    layer: 7,
  };
}
