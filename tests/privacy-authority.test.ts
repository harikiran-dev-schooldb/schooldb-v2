import assert from "node:assert/strict";
import test from "node:test";

import { hasPermission, PERMISSIONS } from "../src/lib/access-control.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import type { AuthorizationActor } from "../src/lib/authorization/types.ts";
import {
  canConfigurePlatformPrivacy,
  canManageSchoolPrivacy,
  canOwnSchoolVault,
} from "../src/features/privacy/privacy-policy-core.ts";
import { canApproveContactAccess } from "../src/features/contact-access/policy.ts";

function makeActor(overrides: Partial<AuthorizationActor> = {}): AuthorizationActor {
  return {
    userId: "user-1",
    isUserActive: true,
    membershipId: "mem-1",
    isMembershipActive: true,
    schoolId: "school-a",
    role: "SCHOOL_ADMIN",
    designation: "School Administrator",
    isPrivacyAuthority: false,
    authorizationVersion: 1,
    customPermissionsEnabled: false,
    permissions: [],
    school: { routeAccessRestricted: false, allowedRoutes: [] },
    ...overrides,
  };
}

test("CV-01: renaming or creating a designation named Principal never grants privacy or Vault authority", () => {
  const renamedAdmin = makeActor({
    role: "SCHOOL_ADMIN",
    designation: "Principal",
    isPrivacyAuthority: false,
  });
  assert.equal(canOwnSchoolVault(renamedAdmin), false);
  assert.equal(canManageSchoolPrivacy(renamedAdmin), false);
  assert.equal(
    canApproveContactAccess({
      id: "mem-1",
      schoolId: "school-a",
      role: "SCHOOL_ADMIN",
      designation: "Principal",
      isPrivacyAuthority: false,
      isActive: true,
    }),
    false,
  );
  assert.equal(
    evaluateAuthorization({ actor: renamedAdmin, requireVaultOwner: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
  assert.equal(
    evaluateAuthorization({ actor: renamedAdmin, requirePrivacyManager: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
});

test("CV-01: explicit SCHOOL_ADMIN Privacy Authority retains access regardless of display designation", () => {
  const authority = makeActor({
    role: "SCHOOL_ADMIN",
    designation: "Head of School",
    isPrivacyAuthority: true,
  });
  assert.equal(canOwnSchoolVault(authority), true);
  assert.equal(canManageSchoolPrivacy(authority), true);
  assert.equal(
    evaluateAuthorization({ actor: authority, requireVaultOwner: true }).allowed,
    true,
  );
  assert.equal(
    evaluateAuthorization({ actor: authority, requirePrivacyManager: true }).allowed,
    true,
  );

  // Inactive authority is immediately denied
  assert.equal(
    canOwnSchoolVault({ ...authority, isActive: false }),
    false,
  );
});

test("CV-01: custom permissions and non-admin roles cannot acquire privacy authority", () => {
  const teacherWithFlag = makeActor({
    role: "TEACHER",
    designation: "Principal",
    isPrivacyAuthority: true,
    customPermissionsEnabled: true,
    permissions: ["STUDENTS:MANAGE", "REPORTS:MANAGE"],
  });
  assert.equal(canOwnSchoolVault(teacherWithFlag), false);
  assert.equal(canManageSchoolPrivacy(teacherWithFlag), false);
  assert.equal(
    evaluateAuthorization({
      actor: teacherWithFlag,
      requireVaultOwner: true,
      delegable: true,
      modulePolicy: { modules: ["STUDENTS"], required: "MANAGE", delegable: true },
    }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
});

test("CV-02: Super Admin has platform privacy config only, never school Privacy Authority or contact approval", () => {
  const superAdmin = makeActor({
    role: "SUPER_ADMIN",
    designation: "Principal",
    isPrivacyAuthority: true,
  });
  assert.equal(canConfigurePlatformPrivacy(superAdmin), true);
  assert.equal(canManageSchoolPrivacy(superAdmin), false);
  assert.equal(canOwnSchoolVault(superAdmin), false);
  assert.equal(hasPermission("SUPER_ADMIN", PERMISSIONS.MANAGE_SCHOOL_PRIVACY), false);
  assert.equal(
    canApproveContactAccess({
      id: "mem-sa",
      schoolId: "school-a",
      role: "SUPER_ADMIN",
      designation: "Principal",
      isPrivacyAuthority: true,
      isActive: true,
    }),
    false,
  );
  assert.equal(
    evaluateAuthorization({ actor: superAdmin, requirePrivacyManager: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
});

test("cross-school privacy authority cannot operate on another school's resource", () => {
  const authority = makeActor({
    schoolId: "school-a",
    role: "SCHOOL_ADMIN",
    isPrivacyAuthority: true,
  });
  assert.equal(
    evaluateAuthorization({
      actor: authority,
      requireVaultOwner: true,
      resource: { schoolId: "school-b" },
    }).reason,
    "DENIED_CROSS_TENANT",
  );
});

test("Phase 3 closure: vault-authorization and principal-succession fail closed on null ownerMembershipId and revoke former devices", async () => {
  const { readFileSync } = await import("node:fs");
  const vaultAuthSrc = readFileSync(
    new URL("../src/features/privacy/vault-authorization.ts", import.meta.url),
    "utf8",
  );
  const successionSrc = readFileSync(
    new URL("../src/features/privacy/principal-succession.service.ts", import.meta.url),
    "utf8",
  );
  const vaultServiceSrc = readFileSync(
    new URL("../src/features/privacy/vault.service.ts", import.meta.url),
    "utf8",
  );
  const contactAccessSrc = readFileSync(
    new URL("../src/features/contact-access/service.ts", import.meta.url),
    "utf8",
  );

  // Fail closed when ownerMembershipId is null or mismatched
  assert.match(vaultAuthSrc, /!vault\.ownerMembershipId\s*\|\|\s*vault\.ownerMembershipId\s*!==\s*membership\.id/);
  assert.match(successionSrc, /!vault\.ownerMembershipId\s*\|\|\s*vault\.ownerMembershipId\s*!==\s*actor\.id/);

  // Succession revokes former Principal's Vault devices atomically
  assert.match(successionSrc, /revokeVaultDevices:\s*true/);

  // Vault initialization binds ownerMembershipId
  assert.match(vaultServiceSrc, /ownerMembershipId:\s*principal\.id/);

  // Contact access notifications query isPrivacyAuthority instead of designation string
  assert.equal(/designation:\s*\{\s*equals:\s*"Principal"/i.test(contactAccessSrc), false);
  assert.match(contactAccessSrc, /isPrivacyAuthority:\s*true/);
});

test("Phase 3 closure: Phase 3 migration replaces legacy designation-based PostgreSQL ContactAccessGrant trigger functions", async () => {
  const { readFileSync } = await import("node:fs");
  const migrationSql = readFileSync(
    new URL("../prisma/migrations/20270101223000_rbac_phase3_privacy_authority/migration.sql", import.meta.url),
    "utf8",
  );

  assert.match(migrationSql, /CREATE OR REPLACE FUNCTION schooldb_contact_grant_approval_guard\(\)/);
  assert.match(migrationSql, /CREATE OR REPLACE FUNCTION schooldb_contact_grant_update_guard\(\)/);
  assert.match(migrationSql, /approver\."isPrivacyAuthority"\s*=\s*true/);
  assert.match(migrationSql, /sv\."ownerMembershipId"\s*=\s*approver\.id/);
  assert.match(migrationSql, /m\."isPrivacyAuthority"\s*=\s*true/);
  assert.equal(/upper\(btrim\(approver\.designation\)\)/i.test(migrationSql), false);
  assert.equal(/upper\(btrim\(m\.designation\)\)/i.test(migrationSql), false);
});

test("Phase 3 closure: isolated DB integration runner normalizes inet_server_addr() with host() while preserving localhost and cleanup guards", async () => {
  const { readFileSync } = await import("node:fs");
  const runnerSrc = readFileSync(
    new URL("../scripts/run-phase3-db-integration.sh", import.meta.url),
    "utf8",
  );

  assert.match(runnerSrc, /COALESCE\(host\(inet_server_addr\(\)\), 'local'\)/);
  assert.equal(/inet_server_addr\(\)::text/.test(runnerSrc), false);
  assert.match(runnerSrc, /DB_CREATED=0/);
  assert.match(runnerSrc, /DB_CREATED=1/);
  assert.match(runnerSrc, /KEEP_DB_ON_FAIL/);
  assert.match(runnerSrc, /EFFECTIVE_ADDR.*127\.0\.0\.1.*::1.*local/);
});
