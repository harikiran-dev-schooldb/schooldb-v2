import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_PERMISSION_TEMPLATES,
  DEFAULT_SCHOOL_DESIGNATIONS,
  didPermissionsNarrow,
  isAssignableStaffRole,
  validateDelegationBoundary,
} from "../src/features/designations/defaults.ts";
import {
  evaluateAuthorization,
  resolveEffectivePermissions,
} from "../src/lib/authorization/engine.ts";
import { BASE_ROLES, type AuthorizationActor } from "../src/lib/authorization/types.ts";

const OPEN_SCHOOL = {
  moduleAccessRestricted: false,
  routeAccessRestricted: false,
  allowedRoutes: [],
};

function makeActor(overrides: Partial<AuthorizationActor> = {}): AuthorizationActor {
  return {
    userId: "user_1",
    membershipId: "mem_1",
    isMembershipActive: true,
    schoolId: "school_1",
    role: "TEACHER",
    designation: "Class Teacher",
    isPrivacyAuthority: false,
    authorizationVersion: 1,
    customPermissionsEnabled: false,
    permissions: [],
    actionPermissions: [],
    dataScope: null,
    permissionTemplate: null,
    school: OPEN_SCHOOL,
    ...overrides,
  };
}

describe("Phase 4: School Designations & Permission Templates", () => {
  it("preserves exactly 7 immutable base roles and restricts assignable staff roles", () => {
    assert.deepEqual(BASE_ROLES, [
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "TEACHER",
      "ACCOUNTANT",
      "RECEPTIONIST",
      "PARENT",
      "STUDENT",
    ]);
    assert.equal(isAssignableStaffRole("TEACHER"), true);
    assert.equal(isAssignableStaffRole("SCHOOL_ADMIN"), true);
    assert.equal(isAssignableStaffRole("SUPER_ADMIN"), false);
    assert.equal(isAssignableStaffRole("PARENT"), false);
    assert.equal(isAssignableStaffRole("STUDENT"), false);
  });

  it("provides the 13 suggested default school designations and role-derived templates", () => {
    assert.equal(DEFAULT_SCHOOL_DESIGNATIONS.length, 13);
    assert.ok(DEFAULT_PERMISSION_TEMPLATES.length >= 9);
    const names = DEFAULT_SCHOOL_DESIGNATIONS.map((d) => d.name);
    for (const expected of [
      "Principal",
      "Vice Principal",
      "Director",
      "Academic Coordinator",
      "Head of Department",
      "Examination Officer",
      "Class Teacher",
      "Admissions Officer",
      "Finance Manager",
      "Librarian",
      "Transport Manager",
      "HR Manager",
      "Inventory Manager",
    ]) {
      assert.ok(names.includes(expected), `Missing default designation: ${expected}`);
    }
  });

  it("resolves effective permissions with deterministic precedence: Staff Override > Active Template > Base Role", () => {
    const template = {
      id: "tpl_exam",
      name: "Examination Officer",
      baseRole: "TEACHER",
      isActive: true,
      modulePermissions: ["STUDENTS:VIEW", "LEARNING:MANAGE", "REPORTS:VIEW"],
      actionPermissions: ["STUDENTS:VIEW", "EXAMS:VIEW", "EXAMS:PUBLISH", "REPORTS:EXPORT"],
      defaultScope: { level: "SCHOOL" },
    };

    // 1. Base role only
    const baseEff = resolveEffectivePermissions(makeActor());
    assert.equal(baseEff.source, "BASE_ROLE");
    assert.equal(baseEff.dataScope.level, "ASSIGNED");

    // 2. Active template inherited
    const tplEff = resolveEffectivePermissions(
      makeActor({ permissionTemplateId: template.id, permissionTemplate: template }),
    );
    assert.equal(tplEff.source, "PERMISSION_TEMPLATE");
    assert.equal(tplEff.templateId, template.id);
    assert.equal(tplEff.dataScope.level, "SCHOOL");
    assert.ok(tplEff.actionPermissions.includes("EXAMS:PUBLISH"));

    // 3. Explicit staff override wins over template
    const overrideEff = resolveEffectivePermissions(
      makeActor({
        permissionTemplateId: template.id,
        permissionTemplate: template,
        customPermissionsEnabled: true,
        permissions: ["STUDENTS:VIEW"],
        actionPermissions: ["STUDENTS:VIEW"],
        dataScope: { level: "CLASS", classIds: ["cls_1"] },
      }),
    );
    assert.equal(overrideEff.source, "STAFF_OVERRIDE");
    assert.deepEqual(overrideEff.actionPermissions, ["STUDENTS:VIEW"]);
    assert.equal(overrideEff.dataScope.level, "CLASS");
    assert.deepEqual(overrideEff.dataScope.classIds, ["cls_1"]);

    // 4. Archived broad template revokes extra template grants (EXAMS:PUBLISH, REPORTS:VIEW, SCHOOL scope)
    const archivedBroadEff = resolveEffectivePermissions(
      makeActor({
        permissionTemplateId: template.id,
        permissionTemplate: { ...template, isActive: false },
      }),
    );
    assert.equal(archivedBroadEff.source, "BASE_ROLE");
    assert.equal(archivedBroadEff.templateId, null);
    assert.equal(archivedBroadEff.actionPermissions.includes("EXAMS:PUBLISH"), false);
    assert.equal(archivedBroadEff.modulePermissions.includes("REPORTS:VIEW"), false);
    assert.equal(archivedBroadEff.dataScope.level, "ASSIGNED");

    // 5. Archived restrictive template NEVER expands privileges to broader base-role defaults
    const restrictiveTemplate = {
      id: "tpl_restricted",
      name: "Read-Only Trainee",
      baseRole: "TEACHER",
      isActive: false,
      modulePermissions: ["STUDENTS:VIEW"],
      actionPermissions: ["STUDENTS:VIEW"],
      defaultScope: { level: "OWN" },
    };
    const archivedRestrictiveEff = resolveEffectivePermissions(
      makeActor({
        permissionTemplateId: restrictiveTemplate.id,
        permissionTemplate: restrictiveTemplate,
      }),
    );
    assert.deepEqual(archivedRestrictiveEff.modulePermissions, ["STUDENTS:VIEW"]);
    assert.deepEqual(archivedRestrictiveEff.actionPermissions, ["STUDENTS:VIEW"]);
    assert.equal(archivedRestrictiveEff.dataScope.level, "OWN");
  });

  it("never elevates PARENT or STUDENT even if a template or override is attached", () => {
    const parentEff = resolveEffectivePermissions(
      makeActor({
        role: "PARENT",
        customPermissionsEnabled: true,
        permissions: ["STUDENTS:MANAGE", "FEES:MANAGE"],
        actionPermissions: ["STUDENTS:DELETE"],
        dataScope: { level: "SCHOOL" },
      }),
    );
    assert.equal(parentEff.source, "SELF_SERVICE_ROLE");
    assert.deepEqual(parentEff.modulePermissions, []);
    assert.deepEqual(parentEff.actionPermissions, []);
    assert.equal(parentEff.dataScope.level, "OWN");
  });

  it("enforces delegation boundary to prevent privilege escalation", () => {
    const ceiling = {
      role: "TEACHER",
      modulePermissions: ["STUDENTS:VIEW", "ATTENDANCE:MANAGE"],
      actionPermissions: ["STUDENTS:VIEW", "ATTENDANCE:VIEW", "ATTENDANCE:CREATE"],
      dataScope: { level: "ASSIGNED" as const },
    };

    const escalatedModule = validateDelegationBoundary(ceiling, {
      modulePermissions: ["STUDENTS:MANAGE"],
      actionPermissions: ["STUDENTS:VIEW"],
      dataScope: { level: "ASSIGNED" },
    });
    assert.equal(escalatedModule.allowed, false);

    const escalatedScope = validateDelegationBoundary(ceiling, {
      modulePermissions: ["STUDENTS:VIEW"],
      actionPermissions: ["STUDENTS:VIEW"],
      dataScope: { level: "SCHOOL" },
    });
    assert.equal(escalatedScope.allowed, false);

    const validDelegation = validateDelegationBoundary(ceiling, {
      modulePermissions: ["STUDENTS:VIEW"],
      actionPermissions: ["STUDENTS:VIEW"],
      dataScope: { level: "OWN" },
    });
    assert.equal(validDelegation.allowed, true);
  });

  it("detects permission narrowing for revocation triggers", () => {
    const before = {
      modulePermissions: ["STUDENTS:MANAGE", "ATTENDANCE:MANAGE"],
      actionPermissions: ["STUDENTS:VIEW", "STUDENTS:UPDATE", "ATTENDANCE:VIEW"],
      dataScope: { level: "SCHOOL" as const },
    };
    const afterNarrowedAction = {
      ...before,
      actionPermissions: ["STUDENTS:VIEW", "ATTENDANCE:VIEW"],
    };
    assert.equal(didPermissionsNarrow(before, afterNarrowedAction), true);

    const afterNarrowedScope = {
      ...before,
      dataScope: { level: "CLASS" as const, classIds: ["cls_1"] },
    };
    assert.equal(didPermissionsNarrow(before, afterNarrowedScope), true);

    assert.equal(didPermissionsNarrow(before, before), false);
  });

  it("protects Phase 3 invariants: Principal designation or template NEVER grants Privacy Authority or Vault ownership", () => {
    const teacherNamedPrincipal = makeActor({
      role: "TEACHER",
      designation: "Principal",
      isPrivacyAuthority: false,
      customPermissionsEnabled: true,
      permissions: ["STUDENTS:MANAGE", "STAFF:MANAGE"],
    });

    const privacyDecision = evaluateAuthorization({
      actor: teacherNamedPrincipal,
      requirePrivacyManager: true,
    });
    assert.equal(privacyDecision.allowed, false);
    assert.equal(privacyDecision.reason, "DENIED_PRIVACY_AUTHORITY");

    const vaultDecision = evaluateAuthorization({
      actor: teacherNamedPrincipal,
      requireVaultOwner: true,
    });
    assert.equal(vaultDecision.allowed, false);
    assert.equal(vaultDecision.reason, "DENIED_PRIVACY_AUTHORITY");

    // SUPER_ADMIN remains excluded from school privacy/Vault
    const superAdminVault = evaluateAuthorization({
      actor: makeActor({ role: "SUPER_ADMIN", isPrivacyAuthority: false }),
      requireVaultOwner: true,
    });
    assert.equal(superAdminVault.allowed, false);
  });
});
