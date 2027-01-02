import type { Prisma, PrismaClient, Role } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import {
  deriveActionPermissionsFromModules,
  normalizeActionPermissions,
} from "../../lib/authorization/actions.ts";
import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";
import {
  didScopeNarrow,
  getDefaultDataScopeForRole,
  normalizeDataScope,
  type DataScopeConfig,
} from "../../lib/authorization/scopes.ts";
import {
  revokeStaffAuthorizations,
  type RevocationAuditActor,
} from "../../lib/authorization/revocation.ts";
import { normalizeStaffPermissions } from "../../lib/staff-permissions.ts";
import type { RouteAccessConfig } from "../../lib/route-access.ts";
import {
  DEFAULT_PERMISSION_TEMPLATES,
  DEFAULT_SCHOOL_DESIGNATIONS,
  didPermissionsNarrow,
  isAssignableStaffRole,
  normalizeDirectoryKey,
  normalizeDirectoryName,
  validateDelegationBoundary,
} from "./defaults.ts";

export type DesignationAdminActor = RevocationAuditActor & {
  school: RouteAccessConfig;
  customPermissionsEnabled: boolean;
  permissions: readonly string[];
  actionPermissions?: readonly string[];
  dataScope?: unknown;
  isPrivacyAuthority?: boolean;
};

function assertAdminActor(actor: DesignationAdminActor) {
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) {
    throw new ApiError(
      403,
      "Only school administrators can manage designations and permission templates.",
    );
  }
}

async function validateScopeEntitiesBelongToSchool(
  tx: Prisma.TransactionClient,
  schoolId: string,
  scope: DataScopeConfig | null,
) {
  if (!scope) return;
  if (scope.classIds && scope.classIds.length > 0) {
    const count = await tx.class.count({
      where: { schoolId, id: { in: scope.classIds } },
    });
    if (count !== scope.classIds.length) {
      throw new ApiError(
        400,
        "One or more selected classes do not belong to this school.",
      );
    }
  }
  if (scope.sectionIds && scope.sectionIds.length > 0) {
    const count = await tx.section.count({
      where: {
        id: { in: scope.sectionIds },
        class: { schoolId },
      },
    });
    if (count !== scope.sectionIds.length) {
      throw new ApiError(
        400,
        "One or more selected sections do not belong to this school.",
      );
    }
  }
}

function parseOptionalScopeOrThrow(raw: unknown): DataScopeConfig | null {
  if (raw === undefined || raw === null) return null;
  const parsed = normalizeDataScope(raw);
  if (!parsed) {
    throw new ApiError(
      400,
      "Invalid data scope. Supported levels are OWN, ASSIGNED, CLASS, SECTION, and SCHOOL.",
    );
  }
  return parsed;
}

function assertDelegationWithinActorCeiling(
  actor: DesignationAdminActor,
  candidate: {
    modulePermissions: readonly string[];
    actionPermissions: readonly string[];
    dataScope: DataScopeConfig;
  },
) {
  const actorEffective = resolveEffectivePermissions(actor);
  const check = validateDelegationBoundary(
    {
      role: actor.role,
      modulePermissions: actorEffective.modulePermissions,
      actionPermissions: actorEffective.actionPermissions,
      dataScope: actorEffective.dataScope,
    },
    candidate,
  );
  if (!check.allowed) {
    throw new ApiError(403, check.reason);
  }
}

export function createDesignationsService(db: PrismaClient) {
  async function ensureSchoolDefaults(schoolId: string) {
    await db.$transaction(async (tx) => {
      const templateIdByKey = new Map<string, string>();

      for (const tpl of DEFAULT_PERMISSION_TEMPLATES) {
        const name = normalizeDirectoryName(tpl.name);
        const normalizedName = normalizeDirectoryKey(name);
        const modulePermissions = normalizeStaffPermissions(tpl.modulePermissions);
        const actionPermissions = tpl.actionPermissions
          ? normalizeActionPermissions(tpl.actionPermissions)
          : deriveActionPermissionsFromModules(modulePermissions);

        const row = await tx.permissionTemplate.upsert({
          where: { schoolId_normalizedName: { schoolId, normalizedName } },
          create: {
            schoolId,
            name,
            normalizedName,
            description: tpl.description,
            baseRole: tpl.baseRole as Role,
            isSystemDefault: true,
            isActive: true,
            modulePermissions,
            actionPermissions,
            defaultScope: tpl.defaultScope as unknown as Prisma.InputJsonValue,
          },
          update: {},
          select: { id: true, normalizedName: true },
        });
        templateIdByKey.set(row.normalizedName, row.id);
      }

      for (const desig of DEFAULT_SCHOOL_DESIGNATIONS) {
        const name = normalizeDirectoryName(desig.name);
        const normalizedName = normalizeDirectoryKey(name);
        const linkedTemplateId = desig.defaultTemplateName
          ? templateIdByKey.get(normalizeDirectoryKey(desig.defaultTemplateName)) ?? null
          : null;

        await tx.schoolDesignation.upsert({
          where: { schoolId_normalizedName: { schoolId, normalizedName } },
          create: {
            schoolId,
            name,
            normalizedName,
            description: desig.description,
            baseRole: desig.baseRole as Role,
            isSystemDefault: true,
            isActive: true,
            permissionTemplateId: linkedTemplateId,
          },
          update: {},
        });
      }
    });
  }

  async function listSchoolDesignations(schoolId: string) {
    await ensureSchoolDefaults(schoolId);
    return db.schoolDesignation.findMany({
      where: { schoolId },
      include: {
        permissionTemplate: {
          select: { id: true, name: true, baseRole: true, isActive: true },
        },
        _count: {
          select: { memberships: { where: { isActive: true } } },
        },
      },
      orderBy: [{ isActive: "desc" }, { isSystemDefault: "desc" }, { name: "asc" }],
    });
  }

  async function createSchoolDesignation(
    actor: DesignationAdminActor,
    input: {
      name: string;
      description?: string | null;
      baseRole: string;
      permissionTemplateId?: string | null;
    },
  ) {
    assertAdminActor(actor);
    const name = normalizeDirectoryName(input.name ?? "");
    if (name.length < 2) {
      throw new ApiError(400, "Designation name must be at least 2 characters.");
    }
    if (!isAssignableStaffRole(input.baseRole)) {
      throw new ApiError(
        400,
        "Designation base role must be SCHOOL_ADMIN, TEACHER, ACCOUNTANT, or RECEPTIONIST.",
      );
    }
    const normalizedName = normalizeDirectoryKey(name);

    return db.$transaction(async (tx) => {
      const existing = await tx.schoolDesignation.findUnique({
        where: { schoolId_normalizedName: { schoolId: actor.schoolId, normalizedName } },
        select: { id: true },
      });
      if (existing) {
        throw new ApiError(
          409,
          `A designation named "${name}" already exists in this school.`,
        );
      }

      if (input.permissionTemplateId) {
        const tpl = await tx.permissionTemplate.findFirst({
          where: { id: input.permissionTemplateId, schoolId: actor.schoolId, isActive: true },
          select: { id: true },
        });
        if (!tpl) {
          throw new ApiError(
            404,
            "Selected permission template was not found in this school.",
          );
        }
      }

      const created = await tx.schoolDesignation.create({
        data: {
          schoolId: actor.schoolId,
          name,
          normalizedName,
          description: input.description?.trim().slice(0, 300) || null,
          baseRole: input.baseRole as Role,
          isSystemDefault: false,
          isActive: true,
          permissionTemplateId: input.permissionTemplateId || null,
        },
      });

      await tx.auditLog.create({
        data: {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          actorName: actor.user.email || "SchoolDB Admin",
          actorRole: actor.role,
          module: "STAFF",
          action: "CREATE",
          entityType: "SCHOOL_DESIGNATION",
          entityId: created.id,
          summary: `Created school designation "${created.name}" (${created.baseRole}).`,
        },
      });

      return created;
    });
  }

  async function updateSchoolDesignation(
    actor: DesignationAdminActor,
    designationId: string,
    input: {
      name?: string;
      description?: string | null;
      baseRole?: string;
      permissionTemplateId?: string | null;
      isActive?: boolean;
    },
  ) {
    assertAdminActor(actor);

    return db.$transaction(async (tx) => {
      const existing = await tx.schoolDesignation.findFirst({
        where: { id: designationId, schoolId: actor.schoolId },
      });
      if (!existing) {
        throw new ApiError(404, "Designation not found.");
      }

      const nextName =
        input.name !== undefined ? normalizeDirectoryName(input.name) : existing.name;
      if (nextName.length < 2) {
        throw new ApiError(400, "Designation name must be at least 2 characters.");
      }
      const nextNormalizedName = normalizeDirectoryKey(nextName);

      if (nextNormalizedName !== existing.normalizedName) {
        const conflict = await tx.schoolDesignation.findUnique({
          where: {
            schoolId_normalizedName: {
              schoolId: actor.schoolId,
              normalizedName: nextNormalizedName,
            },
          },
          select: { id: true },
        });
        if (conflict && conflict.id !== existing.id) {
          throw new ApiError(
            409,
            `A designation named "${nextName}" already exists in this school.`,
          );
        }
      }

      if (input.baseRole !== undefined && !isAssignableStaffRole(input.baseRole)) {
        throw new ApiError(400, "Invalid base role for designation.");
      }

      if (input.permissionTemplateId) {
        const tpl = await tx.permissionTemplate.findFirst({
          where: { id: input.permissionTemplateId, schoolId: actor.schoolId, isActive: true },
          select: { id: true },
        });
        if (!tpl) {
          throw new ApiError(
            404,
            "Selected permission template was not found in this school.",
          );
        }
      }

      const updated = await tx.schoolDesignation.update({
        where: { id: existing.id },
        data: {
          name: nextName,
          normalizedName: nextNormalizedName,
          description:
            input.description !== undefined
              ? input.description?.trim().slice(0, 300) || null
              : existing.description,
          baseRole: (input.baseRole as Role | undefined) ?? existing.baseRole,
          permissionTemplateId:
            input.permissionTemplateId !== undefined
              ? input.permissionTemplateId
              : existing.permissionTemplateId,
          isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
        },
      });

      if (nextName !== existing.name) {
        await tx.membership.updateMany({
          where: { schoolId: actor.schoolId, designationId: existing.id },
          data: { designation: nextName },
        });
      }

      await tx.auditLog.create({
        data: {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          actorName: actor.user.email || "SchoolDB Admin",
          actorRole: actor.role,
          module: "STAFF",
          action: "UPDATE",
          entityType: "SCHOOL_DESIGNATION",
          entityId: updated.id,
          summary: `Updated school designation "${updated.name}".`,
        },
      });

      return updated;
    });
  }

  async function listPermissionTemplates(schoolId: string) {
    await ensureSchoolDefaults(schoolId);
    return db.permissionTemplate.findMany({
      where: { schoolId },
      include: {
        _count: {
          select: {
            memberships: { where: { isActive: true } },
            designations: { where: { isActive: true } },
          },
        },
      },
      orderBy: [{ isActive: "desc" }, { isSystemDefault: "desc" }, { name: "asc" }],
    });
  }

  async function createPermissionTemplate(
    actor: DesignationAdminActor,
    input: {
      name: string;
      description?: string | null;
      baseRole: string;
      modulePermissions?: readonly string[];
      actionPermissions?: readonly string[];
      defaultScope?: unknown;
    },
  ) {
    assertAdminActor(actor);
    const name = normalizeDirectoryName(input.name ?? "");
    if (name.length < 2) {
      throw new ApiError(400, "Template name must be at least 2 characters.");
    }
    if (!isAssignableStaffRole(input.baseRole)) {
      throw new ApiError(
        400,
        "Template base role must be SCHOOL_ADMIN, TEACHER, ACCOUNTANT, or RECEPTIONIST.",
      );
    }

    const modulePermissions = normalizeStaffPermissions(input.modulePermissions ?? []);
    const actionPermissions =
      input.actionPermissions && input.actionPermissions.length > 0
        ? normalizeActionPermissions(input.actionPermissions)
        : deriveActionPermissionsFromModules(modulePermissions);
    const defaultScope =
      parseOptionalScopeOrThrow(input.defaultScope) ??
      getDefaultDataScopeForRole(input.baseRole);

    assertDelegationWithinActorCeiling(actor, {
      modulePermissions,
      actionPermissions,
      dataScope: defaultScope,
    });

    const normalizedName = normalizeDirectoryKey(name);

    return db.$transaction(async (tx) => {
      const existing = await tx.permissionTemplate.findUnique({
        where: { schoolId_normalizedName: { schoolId: actor.schoolId, normalizedName } },
        select: { id: true },
      });
      if (existing) {
        throw new ApiError(
          409,
          `A permission template named "${name}" already exists in this school.`,
        );
      }

      await validateScopeEntitiesBelongToSchool(tx, actor.schoolId, defaultScope);

      const created = await tx.permissionTemplate.create({
        data: {
          schoolId: actor.schoolId,
          name,
          normalizedName,
          description: input.description?.trim().slice(0, 300) || null,
          baseRole: input.baseRole as Role,
          isSystemDefault: false,
          isActive: true,
          modulePermissions,
          actionPermissions,
          defaultScope: defaultScope as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          actorName: actor.user.email || "SchoolDB Admin",
          actorRole: actor.role,
          module: "STAFF",
          action: "CREATE",
          entityType: "PERMISSION_TEMPLATE",
          entityId: created.id,
          summary: `Created permission template "${created.name}" (${created.baseRole}).`,
        },
      });

      return created;
    });
  }

  async function updatePermissionTemplate(
    actor: DesignationAdminActor,
    templateId: string,
    input: {
      name?: string;
      description?: string | null;
      baseRole?: string;
      modulePermissions?: readonly string[];
      actionPermissions?: readonly string[];
      defaultScope?: unknown;
      isActive?: boolean;
    },
  ) {
    assertAdminActor(actor);

    return db.$transaction(async (tx) => {
      const existing = await tx.permissionTemplate.findFirst({
        where: { id: templateId, schoolId: actor.schoolId },
      });
      if (!existing) {
        throw new ApiError(404, "Permission template not found.");
      }

      const nextName =
        input.name !== undefined ? normalizeDirectoryName(input.name) : existing.name;
      if (nextName.length < 2) {
        throw new ApiError(400, "Template name must be at least 2 characters.");
      }
      const nextNormalizedName = normalizeDirectoryKey(nextName);

      if (nextNormalizedName !== existing.normalizedName) {
        const conflict = await tx.permissionTemplate.findUnique({
          where: {
            schoolId_normalizedName: {
              schoolId: actor.schoolId,
              normalizedName: nextNormalizedName,
            },
          },
          select: { id: true },
        });
        if (conflict && conflict.id !== existing.id) {
          throw new ApiError(
            409,
            `A permission template named "${nextName}" already exists in this school.`,
          );
        }
      }

      const nextBaseRole = input.baseRole ?? existing.baseRole;
      if (!isAssignableStaffRole(nextBaseRole)) {
        throw new ApiError(400, "Invalid base role for permission template.");
      }

      const nextModules =
        input.modulePermissions !== undefined
          ? normalizeStaffPermissions(input.modulePermissions)
          : existing.modulePermissions;
      const nextActions =
        input.actionPermissions !== undefined
          ? normalizeActionPermissions(input.actionPermissions)
          : input.modulePermissions !== undefined
            ? deriveActionPermissionsFromModules(nextModules)
            : existing.actionPermissions;
      const prevScope =
        normalizeDataScope(existing.defaultScope) ??
        getDefaultDataScopeForRole(existing.baseRole);
      const nextScope =
        input.defaultScope !== undefined
          ? parseOptionalScopeOrThrow(input.defaultScope) ??
            getDefaultDataScopeForRole(nextBaseRole)
          : prevScope;

      assertDelegationWithinActorCeiling(actor, {
        modulePermissions: nextModules,
        actionPermissions: nextActions,
        dataScope: nextScope,
      });
      await validateScopeEntitiesBelongToSchool(tx, actor.schoolId, nextScope);

      const nextIsActive = input.isActive !== undefined ? input.isActive : existing.isActive;
      const permissionsReduced =
        (!nextIsActive && existing.isActive) ||
        didPermissionsNarrow(
          {
            modulePermissions: existing.modulePermissions,
            actionPermissions: existing.actionPermissions,
            dataScope: prevScope,
          },
          {
            modulePermissions: nextModules,
            actionPermissions: nextActions,
            dataScope: nextScope,
          },
        );
      const scopeNarrowed = didScopeNarrow(prevScope, nextScope);

      const updated = await tx.permissionTemplate.update({
        where: { id: existing.id },
        data: {
          name: nextName,
          normalizedName: nextNormalizedName,
          description:
            input.description !== undefined
              ? input.description?.trim().slice(0, 300) || null
              : existing.description,
          baseRole: nextBaseRole as Role,
          modulePermissions: nextModules,
          actionPermissions: nextActions,
          defaultScope: nextScope as unknown as Prisma.InputJsonValue,
          isActive: nextIsActive,
        },
      });

      let affectedStaffCount = 0;
      if (permissionsReduced) {
        const affectedMembers = await tx.membership.findMany({
          where: {
            schoolId: actor.schoolId,
            permissionTemplateId: existing.id,
            isActive: true,
            customPermissionsEnabled: false,
          },
          select: { id: true, userId: true },
        });

        for (const member of affectedMembers) {
          await revokeStaffAuthorizations(tx, {
            schoolId: actor.schoolId,
            targetMembershipId: member.id,
            targetUserId: member.userId,
            reason: "PERMISSIONS_CHANGED",
            actor,
            detail: `Permission template "${updated.name}" updated or archived`,
            revokeContactGrants: scopeNarrowed,
          });
        }
        affectedStaffCount = affectedMembers.length;
      }

      await tx.auditLog.create({
        data: {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          actorName: actor.user.email || "SchoolDB Admin",
          actorRole: actor.role,
          module: "STAFF",
          action: "UPDATE",
          entityType: "PERMISSION_TEMPLATE",
          entityId: updated.id,
          summary: `Updated permission template "${updated.name}" (${affectedStaffCount} inheriting staff refreshed).`,
          metadata: { permissionsReduced, scopeNarrowed, affectedStaffCount },
        },
      });

      return { template: updated, affectedStaffCount };
    });
  }

  async function duplicatePermissionTemplate(
    actor: DesignationAdminActor,
    templateId: string,
    newName?: string,
  ) {
    assertAdminActor(actor);
    const source = await db.permissionTemplate.findFirst({
      where: { id: templateId, schoolId: actor.schoolId },
    });
    if (!source) {
      throw new ApiError(404, "Source permission template not found.");
    }

    const candidateName = normalizeDirectoryName(
      newName?.trim() || `${source.name} (Copy)`,
    );
    return createPermissionTemplate(actor, {
      name: candidateName,
      description: source.description,
      baseRole: source.baseRole,
      modulePermissions: source.modulePermissions,
      actionPermissions: source.actionPermissions,
      defaultScope: source.defaultScope,
    });
  }

  async function updateStaffAuthorizationProfile(
    actor: DesignationAdminActor,
    targetMembershipId: string,
    input: {
      designationId?: string | null;
      permissionTemplateId?: string | null;
      customPermissionsEnabled?: boolean;
      permissions?: readonly string[];
      actionPermissions?: readonly string[];
      dataScope?: unknown;
    },
  ) {
    assertAdminActor(actor);

    return db.$transaction(async (tx) => {
      const target = await tx.membership.findFirst({
        where: { id: targetMembershipId, schoolId: actor.schoolId },
        include: {
          permissionTemplate: true,
          schoolDesignation: true,
        },
      });
      if (!target) {
        throw new ApiError(404, "Staff membership not found in this school.");
      }
      if (["SUPER_ADMIN", "PARENT", "STUDENT"].includes(target.role)) {
        throw new ApiError(
          400,
          "Templates and staff permission overrides cannot be applied to this role.",
        );
      }

      let nextDesignationId = target.designationId;
      let nextDesignationLabel = target.designation;
      if (input.designationId !== undefined) {
        if (input.designationId === null || input.designationId === "") {
          nextDesignationId = null;
          nextDesignationLabel = null;
        } else {
          const desig = await tx.schoolDesignation.findFirst({
            where: { id: input.designationId, schoolId: actor.schoolId, isActive: true },
            select: { id: true, name: true },
          });
          if (!desig) {
            throw new ApiError(
              404,
              "Selected designation was not found in this school.",
            );
          }
          nextDesignationId = desig.id;
          nextDesignationLabel = desig.name;
        }
      }

      let nextTemplateId = target.permissionTemplateId;
      let nextTemplate = target.permissionTemplate;
      if (input.permissionTemplateId !== undefined) {
        if (input.permissionTemplateId === null || input.permissionTemplateId === "") {
          nextTemplateId = null;
          nextTemplate = null;
        } else {
          const tpl = await tx.permissionTemplate.findFirst({
            where: {
              id: input.permissionTemplateId,
              schoolId: actor.schoolId,
              isActive: true,
            },
          });
          if (!tpl) {
            throw new ApiError(
              404,
              "Selected permission template was not found in this school.",
            );
          }
          nextTemplateId = tpl.id;
          nextTemplate = tpl;
        }
      }

      const nextCustomEnabled =
        input.customPermissionsEnabled !== undefined
          ? Boolean(input.customPermissionsEnabled)
          : target.customPermissionsEnabled;
      const nextModulePermissions =
        input.permissions !== undefined
          ? normalizeStaffPermissions(input.permissions)
          : target.permissions;
      const nextActionPermissions =
        input.actionPermissions !== undefined
          ? normalizeActionPermissions(input.actionPermissions)
          : target.actionPermissions;
      const nextDataScope =
        input.dataScope !== undefined
          ? parseOptionalScopeOrThrow(input.dataScope)
          : normalizeDataScope(target.dataScope);

      await validateScopeEntitiesBelongToSchool(tx, actor.schoolId, nextDataScope);

      const prevEffective = resolveEffectivePermissions({
        role: target.role,
        school: actor.school,
        customPermissionsEnabled: target.customPermissionsEnabled,
        permissions: target.permissions,
        actionPermissions: target.actionPermissions,
        dataScope: target.dataScope,
        permissionTemplate: target.permissionTemplate,
        isPrivacyAuthority: target.isPrivacyAuthority,
      });

      const nextEffective = resolveEffectivePermissions({
        role: target.role,
        school: actor.school,
        customPermissionsEnabled: nextCustomEnabled,
        permissions: nextModulePermissions,
        actionPermissions: nextActionPermissions,
        dataScope: nextDataScope,
        permissionTemplate: nextTemplate,
        isPrivacyAuthority: target.isPrivacyAuthority,
      });

      assertDelegationWithinActorCeiling(actor, {
        modulePermissions: nextEffective.modulePermissions,
        actionPermissions: nextEffective.actionPermissions,
        dataScope: nextEffective.dataScope,
      });

      const narrowed = didPermissionsNarrow(
        {
          modulePermissions: prevEffective.modulePermissions,
          actionPermissions: prevEffective.actionPermissions,
          dataScope: prevEffective.dataScope,
        },
        {
          modulePermissions: nextEffective.modulePermissions,
          actionPermissions: nextEffective.actionPermissions,
          dataScope: nextEffective.dataScope,
        },
      );
      const scopeNarrowed = didScopeNarrow(
        prevEffective.dataScope,
        nextEffective.dataScope,
      );

      const updated = await tx.membership.update({
        where: { id: target.id },
        data: {
          designationId: nextDesignationId,
          designation: nextDesignationLabel,
          permissionTemplateId: nextTemplateId,
          customPermissionsEnabled: nextCustomEnabled,
          permissions: nextModulePermissions,
          actionPermissions: nextActionPermissions,
          dataScope:
            nextDataScope === null
              ? undefined
              : (nextDataScope as unknown as Prisma.InputJsonValue),
        },
        include: {
          schoolDesignation: true,
          permissionTemplate: true,
        },
      });

      if (
        narrowed ||
        nextTemplateId !== target.permissionTemplateId ||
        nextDesignationId !== target.designationId ||
        nextCustomEnabled !== target.customPermissionsEnabled
      ) {
        await revokeStaffAuthorizations(tx, {
          schoolId: actor.schoolId,
          targetMembershipId: target.id,
          targetUserId: target.userId,
          reason: "PERMISSIONS_CHANGED",
          actor,
          detail:
            "Updated staff designation, permission template, action permissions, or data scope",
          revokeContactGrants: scopeNarrowed,
        });
      }

      return {
        membership: updated,
        effectivePermissions: nextEffective,
        permissionsNarrowed: narrowed,
        scopeNarrowed,
      };
    });
  }

  return {
    ensureSchoolDefaults,
    listSchoolDesignations,
    createSchoolDesignation,
    updateSchoolDesignation,
    listPermissionTemplates,
    createPermissionTemplate,
    updatePermissionTemplate,
    duplicatePermissionTemplate,
    updateStaffAuthorizationProfile,
  };
}
