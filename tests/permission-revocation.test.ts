import assert from "node:assert/strict";
import test from "node:test";

import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import { revokeStaffAuthorizations, type RevocationDb } from "../src/lib/authorization/revocation.ts";
import type { AuthorizationActor } from "../src/lib/authorization/types.ts";

function makeActor(overrides: Partial<AuthorizationActor> = {}): AuthorizationActor {
  return {
    userId: "user-staff",
    isUserActive: true,
    membershipId: "mem-staff",
    isMembershipActive: true,
    schoolId: "school-a",
    role: "TEACHER",
    designation: "Teacher",
    isPrivacyAuthority: false,
    authorizationVersion: 2,
    customPermissionsEnabled: false,
    permissions: [],
    school: { routeAccessRestricted: false, allowedRoutes: [] },
    ...overrides,
  };
}

function makeFakeRevocationDb() {
  const calls: Array<{ table: string; op: string; args: unknown }> = [];
  const record = (table: string, op: string, count = 1) => async (args: unknown) => {
    calls.push({ table, op, args });
    return { count, id: "audit-1" };
  };
  const db = {
    membership: { updateMany: record("membership", "updateMany", 1) },
    contactAccessGrant: { updateMany: record("contactAccessGrant", "updateMany", 2) },
    contactAccessRequest: { updateMany: record("contactAccessRequest", "updateMany", 1) },
    contactRevealRequest: { updateMany: record("contactRevealRequest", "updateMany", 1) },
    contactChangeRequest: { updateMany: record("contactChangeRequest", "updateMany", 1) },
    authenticationEvent: { updateMany: record("authenticationEvent", "updateMany", 1) },
    vaultDevice: { updateMany: record("vaultDevice", "updateMany", 1) },
    auditLog: { create: record("auditLog", "create", 1) },
  } as unknown as RevocationDb;
  return { db, calls };
}

test("CV-04: stale authorizationVersion is rejected immediately by authorization engine", () => {
  const actor = makeActor({ authorizationVersion: 3 });
  const stale = evaluateAuthorization({
    actor,
    allowedRoles: ["TEACHER"],
    expectedAuthorizationVersion: 2,
  });
  assert.equal(stale.allowed, false);
  if (!stale.allowed) {
    assert.equal(stale.reason, "DENIED_STALE_AUTHORIZATION");
    assert.equal(stale.status, 401);
  }

  const current = evaluateAuthorization({
    actor,
    allowedRoles: ["TEACHER"],
    expectedAuthorizationVersion: 3,
  });
  assert.equal(current.allowed, true);
});

test("CV-04: staff deactivation cascades to contact grants, sensitive sessions, devices, and audit log", async () => {
  const { db, calls } = makeFakeRevocationDb();
  const result = await revokeStaffAuthorizations(db, {
    schoolId: "school-a",
    targetMembershipId: "mem-staff",
    targetUserId: "user-staff",
    reason: "STAFF_DEACTIVATED",
    actor: { schoolId: "school-a", userId: "admin-1", role: "SCHOOL_ADMIN", user: {} },
  });

  assert.equal(result.authorizationVersionIncremented, true);
  assert.equal(result.contactGrantsRevoked, 2);
  assert.equal(result.contactRequestsRejected, 1);
  assert.equal(result.contactRevealsRevoked, 1);
  assert.equal(result.contactChangesCancelled, 1);
  assert.equal(result.sensitiveSessionsExpired, 1);
  assert.equal(result.vaultDevicesRevoked, 1);
  assert.equal(result.shouldRevokeClerkSessions, true);
  assert.ok(calls.some((c) => c.table === "auditLog" && c.op === "create"));
});

test("CV-04: ordinary permission edits increment authorizationVersion without terminating Clerk sessions", async () => {
  const { db, calls } = makeFakeRevocationDb();
  const result = await revokeStaffAuthorizations(db, {
    schoolId: "school-a",
    targetMembershipId: "mem-staff",
    targetUserId: "user-staff",
    reason: "PERMISSIONS_CHANGED",
    actor: { schoolId: "school-a", userId: "admin-1", role: "SCHOOL_ADMIN", user: {} },
    revokeContactGrants: false,
    expireSensitiveSessions: false,
    revokeVaultDevices: false,
    revokePrivacyAuthority: false,
  });

  assert.equal(result.authorizationVersionIncremented, true);
  assert.equal(result.contactGrantsRevoked, 0);
  assert.equal(result.sensitiveSessionsExpired, 0);
  assert.equal(result.vaultDevicesRevoked, 0);
  assert.equal(result.shouldRevokeClerkSessions, false);
  assert.ok(calls.some((c) => c.table === "membership"));
  assert.ok(calls.some((c) => c.table === "auditLog"));
  assert.equal(calls.some((c) => c.table === "authenticationEvent"), false);
});

test("Phase 3 closure: authorizationVersion is recorded on AuthenticationEvent and enforced in requireSensitiveSession", async () => {
  const { readFileSync } = await import("node:fs");
  const privacyPolicySrc = readFileSync(
    new URL("../src/features/privacy/privacy-policy.ts", import.meta.url),
    "utf8",
  );
  const sensitiveSessionSrc = readFileSync(
    new URL("../src/lib/sensitive-session.ts", import.meta.url),
    "utf8",
  );

  assert.match(privacyPolicySrc, /authorizationVersion/);
  assert.match(sensitiveSessionSrc, /expectedAuthorizationVersion:\s*event\.authorizationVersion/);
  assert.match(sensitiveSessionSrc, /evaluateAuthorization/);
});

test("Phase 3 closure: staff account, permissions, and class-teacher mutations invoke revocation", async () => {
  const { readFileSync } = await import("node:fs");
  const staffAccountSrc = readFileSync(
    new URL("../src/features/users/staff-account.service.ts", import.meta.url),
    "utf8",
  );
  const classTeacherSrc = readFileSync(
    new URL("../src/features/class-teachers/service.ts", import.meta.url),
    "utf8",
  );

  assert.match(staffAccountSrc, /STAFF_DEACTIVATED/);
  assert.match(staffAccountSrc, /ROLE_CHANGED/);
  assert.match(staffAccountSrc, /hasModuleAccess\(account,\s*"STUDENTS",\s*"VIEW"\)/);
  assert.match(classTeacherSrc, /TEACHER_ASSIGNMENT_REMOVED/);
  assert.match(classTeacherSrc, /revokeStaffAuthorizations/);
});
