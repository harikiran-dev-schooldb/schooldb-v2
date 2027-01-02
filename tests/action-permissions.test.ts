import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  deriveActionPermissionsFromModules,
  encodeActionPermission,
  isValidResourceAction,
  normalizeActionPermissions,
  parseActionPermission,
} from "../src/lib/authorization/actions.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import type { AuthorizationActor } from "../src/lib/authorization/types.ts";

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
    designation: "Teacher",
    isPrivacyAuthority: false,
    authorizationVersion: 1,
    customPermissionsEnabled: false,
    permissions: [],
    actionPermissions: [],
    school: OPEN_SCHOOL,
    ...overrides,
  };
}

describe("Phase 4: Granular Action Permissions", () => {
  it("validates resource-action pairs and denies unknown or Phase 5 excluded actions", () => {
    assert.equal(isValidResourceAction("EXAMS", "PUBLISH"), true);
    assert.equal(isValidResourceAction("ATTENDANCE", "LOCK"), true);
    assert.equal(isValidResourceAction("ATTENDANCE", "PUBLISH"), false);
    assert.equal(isValidResourceAction("FEES", "APPROVE"), false);
    assert.equal(isValidResourceAction("FEES", "REJECT"), false);
    assert.equal(isValidResourceAction("VAULT", "UNLOCK"), false);
    assert.equal(isValidResourceAction("UNKNOWN", "VIEW"), false);

    assert.equal(encodeActionPermission("STUDENTS", "EXPORT"), "STUDENTS:EXPORT");
    assert.deepEqual(parseActionPermission("exams:lock"), {
      resource: "EXAMS",
      action: "LOCK",
    });
    assert.equal(parseActionPermission("FEES:APPROVE"), null);
    assert.equal(parseActionPermission("PRIVACY:MANAGE"), null);
  });

  it("normalizes action arrays and strips invalid entries", () => {
    const normalized = normalizeActionPermissions([
      "students:view",
      "STUDENTS:VIEW",
      "FEES:APPROVE",
      "INVALID:ACTION",
      "EXAMS:PUBLISH",
    ]);
    assert.deepEqual(normalized, ["EXAMS:PUBLISH", "STUDENTS:VIEW"]);
  });

  it("derives backward-compatible granular actions from VIEW and MANAGE module levels", () => {
    const derived = deriveActionPermissionsFromModules([
      "STUDENTS:VIEW",
      "ATTENDANCE:MANAGE",
    ]);
    assert.ok(derived.includes("STUDENTS:VIEW"));
    assert.equal(derived.includes("STUDENTS:DELETE"), false);
    assert.ok(derived.includes("ATTENDANCE:CREATE"));
    assert.ok(derived.includes("ATTENDANCE:LOCK"));
  });

  it("enforces granular actions in evaluateAuthorization and respects disabled modules", () => {
    const examOfficer = makeActor({
      customPermissionsEnabled: true,
      permissions: ["ACADEMICS:VIEW", "STUDENTS:VIEW"],
      actionPermissions: ["EXAMS:VIEW", "EXAMS:PUBLISH"],
    });

    const allowedPublish = evaluateAuthorization({
      actor: examOfficer,
      action: { resource: "EXAMS", action: "PUBLISH" },
    });
    assert.equal(allowedPublish.allowed, true);

    const deniedDelete = evaluateAuthorization({
      actor: examOfficer,
      action: { resource: "EXAMS", action: "DELETE" },
    });
    assert.equal(deniedDelete.allowed, false);
    assert.equal(deniedDelete.reason, "DENIED_GRANULAR_ACTION");

    // Disabled module blocks granular action even if listed in actionPermissions
    const restrictedSchoolActor = makeActor({
      role: "SCHOOL_ADMIN",
      school: {
        moduleAccessRestricted: true,
        routeAccessRestricted: true,
        allowedRoutes: ["dashboard"],
      },
    });
    const deniedDisabledMod = evaluateAuthorization({
      actor: restrictedSchoolActor,
      action: { resource: "EXAMS", action: "VIEW" },
    });
    assert.equal(deniedDisabledMod.allowed, false);
    assert.equal(deniedDisabledMod.reason, "DENIED_MODULE_DISABLED");
  });

  it("never lets granular actions override strict role restrictions", () => {
    const teacherWithStaffUpdate = makeActor({
      role: "TEACHER",
      customPermissionsEnabled: true,
      permissions: ["STAFF:MANAGE"],
      actionPermissions: ["STAFF:UPDATE"],
    });

    const decision = evaluateAuthorization({
      actor: teacherWithStaffUpdate,
      strictRoles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
      action: { resource: "STAFF", action: "UPDATE" },
    });
    assert.equal(decision.allowed, false);
    assert.equal(decision.reason, "DENIED_STRICT_ROLE");
  });
});
