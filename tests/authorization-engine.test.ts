import assert from "node:assert/strict";
import test from "node:test";

import { PERMISSIONS } from "../src/lib/access-control.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import { BASE_ROLES, type AuthorizationActor } from "../src/lib/authorization/types.ts";
import {
  classifyApiRequestPath,
  isNonDelegableApiPath,
  permissionPolicyForRequest,
} from "../src/lib/staff-permissions.ts";

function makeActor(overrides: Partial<AuthorizationActor> = {}): AuthorizationActor {
  return {
    userId: "user-1",
    isUserActive: true,
    membershipId: "mem-1",
    isMembershipActive: true,
    schoolId: "school-a",
    role: "TEACHER",
    designation: "Teacher",
    customPermissionsEnabled: false,
    permissions: [],
    school: {
      routeAccessRestricted: false,
      allowedRoutes: [],
    },
    teacherAccess: {
      studentDetailsAccess: true,
      feeAccess: false,
      resultAccess: true,
      timetableAccess: true,
      attendanceAccess: true,
      homeworkAccess: true,
      examAccess: true,
      marksEntryAccess: true,
    },
    ...overrides,
  };
}

test("preserves exactly the seven base roles", () => {
  assert.deepEqual(BASE_ROLES, [
    "SUPER_ADMIN",
    "SCHOOL_ADMIN",
    "TEACHER",
    "ACCOUNTANT",
    "RECEPTIONIST",
    "PARENT",
    "STUDENT",
  ]);
});

test("denies unauthenticated, inactive user, inactive membership, and unknown role", () => {
  assert.equal(
    evaluateAuthorization({ actor: null, requireOperationalRole: true }).reason,
    "DENIED_UNAUTHENTICATED",
  );
  assert.equal(
    evaluateAuthorization({
      actor: makeActor({ isUserActive: false }),
      requireOperationalRole: true,
    }).reason,
    "DENIED_INACTIVE_USER",
  );
  assert.equal(
    evaluateAuthorization({
      actor: makeActor({ isMembershipActive: false }),
      requireOperationalRole: true,
    }).reason,
    "DENIED_INVALID_MEMBERSHIP",
  );
  assert.equal(
    evaluateAuthorization({
      actor: makeActor({ role: "CUSTOM_HACK_ROLE" }),
      requireOperationalRole: true,
    }).reason,
    "DENIED_INVALID_MEMBERSHIP",
  );
});

test("denies unknown/unspecified policies by default", () => {
  const decision = evaluateAuthorization({ actor: makeActor({ role: "SCHOOL_ADMIN" }) });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) {
    assert.equal(decision.reason, "DENIED_UNKNOWN_POLICY");
  }
});

test("CV-03 regression: custom module permissions cannot bypass strictRoles or platform-only SUPER_ADMIN", () => {
  const delegatedAccountant = makeActor({
    role: "ACCOUNTANT",
    customPermissionsEnabled: true,
    permissions: ["FEES:MANAGE", "STUDENTS:MANAGE", "ATTENDANCE:MANAGE", "ADMISSIONS:MANAGE"],
  });

  // Strict role enforcement never allows custom permission override
  const strictDecision = evaluateAuthorization({
    actor: delegatedAccountant,
    strictRoles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    delegable: true,
    modulePolicy: { modules: ["STUDENTS"], required: "MANAGE", delegable: true },
  });
  assert.equal(strictDecision.allowed, false);
  if (!strictDecision.allowed) {
    assert.equal(strictDecision.reason, "DENIED_STRICT_ROLE");
  }

  // Platform-only SUPER_ADMIN role cannot be bypassed via allowedRoles + customPermissionsEnabled
  const superAdminOnly = evaluateAuthorization({
    actor: delegatedAccountant,
    allowedRoles: ["SUPER_ADMIN"],
    delegable: true,
    modulePolicy: { modules: ["FEES"], required: "MANAGE", delegable: true },
  });
  assert.equal(superAdminOnly.allowed, false);
  if (!superAdminOnly.allowed) {
    assert.equal(superAdminOnly.reason, "DENIED_ROLE_OR_PERMISSION");
  }

  // Non-delegable sensitive API prefixes cannot be bypassed
  for (const path of [
    "/api/v1/payment-settings/online-gateways",
    "/api/v1/payment-settings/direct-upi",
    "/api/v1/students/logins/bulk",
    "/api/v1/admissions/governance",
    "/api/v1/attendance/lock-all",
  ]) {
    assert.equal(isNonDelegableApiPath(path), true, path);
  }
  assert.equal(
    classifyApiRequestPath("/api/v1/payment-settings/online-gateways"),
    "ROLE_ONLY",
  );
  assert.equal(
    permissionPolicyForRequest("/api/v1/payment-settings/online-gateways", "demo", "POST"),
    null,
  );
});

test("CV-03 regression: custom module permissions cannot bypass STUDENT_PRIVATE_READ or MANAGE_SCHOOL_PRIVACY", () => {
  const customTeacher = makeActor({
    role: "TEACHER",
    customPermissionsEnabled: true,
    permissions: ["STUDENTS:MANAGE"],
  });

  const privateRead = evaluateAuthorization({
    actor: customTeacher,
    permission: PERMISSIONS.STUDENT_PRIVATE_READ,
    delegable: true,
    modulePolicy: { modules: ["STUDENTS"], required: "VIEW", delegable: true },
  });
  assert.equal(privateRead.allowed, false);

  const privacyManage = evaluateAuthorization({
    actor: customTeacher,
    permission: PERMISSIONS.MANAGE_SCHOOL_PRIVACY,
    delegable: true,
    modulePolicy: { modules: ["STUDENTS"], required: "MANAGE", delegable: true },
  });
  assert.equal(privacyManage.allowed, false);
});

test("preserves legitimate delegated custom permissions on ordinary operational routes", () => {
  const delegatedReceptionist = makeActor({
    role: "RECEPTIONIST",
    customPermissionsEnabled: true,
    permissions: ["TRANSPORT:MANAGE"],
  });

  const allowed = evaluateAuthorization({
    actor: delegatedReceptionist,
    allowedRoles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    delegable: true,
    modulePolicy: { modules: ["TRANSPORT"], required: "MANAGE", delegable: true },
  });
  assert.equal(allowed.allowed, true);
  if (allowed.allowed) {
    assert.equal(allowed.source, "DELEGATED_MODULE_PERMISSION");
  }

  // Custom permissions replace defaults (RECEPTIONIST loses default STUDENTS access)
  const replacedDefault = evaluateAuthorization({
    actor: delegatedReceptionist,
    allowedRoles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"],
    delegable: true,
    modulePolicy: { modules: ["STUDENTS"], required: "VIEW", delegable: true },
  });
  assert.equal(replacedDefault.allowed, false);
});

test("disabled school module cannot be bypassed by staff custom permissions", () => {
  const staff = makeActor({
    role: "ACCOUNTANT",
    customPermissionsEnabled: true,
    permissions: ["TRANSPORT:MANAGE"],
    school: {
      routeAccessRestricted: true,
      allowedRoutes: ["fees/collection"],
    },
  });

  const decision = evaluateAuthorization({
    actor: staff,
    allowedRoles: ["ACCOUNTANT"],
    delegable: true,
    modulePolicy: { modules: ["TRANSPORT"], required: "VIEW", delegable: true },
  });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) {
    assert.equal(decision.reason, "DENIED_MODULE_DISABLED");
  }
});

test("enforces teacher feature switches, data scope checks, and explicit action restrictions", () => {
  const teacher = makeActor({
    role: "TEACHER",
    teacherAccess: {
      studentDetailsAccess: true,
      feeAccess: false,
      resultAccess: true,
      timetableAccess: true,
      attendanceAccess: false,
      homeworkAccess: true,
      examAccess: true,
      marksEntryAccess: true,
    },
  });

  assert.equal(
    evaluateAuthorization({
      actor: teacher,
      allowedRoles: ["TEACHER"],
      teacherFeature: "ATTENDANCE",
    }).reason,
    "DENIED_TEACHER_FEATURE",
  );

  assert.equal(
    evaluateAuthorization({
      actor: teacher,
      allowedRoles: ["TEACHER"],
      scopeCheck: { type: "ASSIGNED_CLASSES", satisfied: false },
    }).reason,
    "DENIED_DATA_SCOPE",
  );

  assert.equal(
    evaluateAuthorization({
      actor: makeActor({ role: "SCHOOL_ADMIN" }),
      strictRoles: ["SCHOOL_ADMIN"],
      actionRestricted: true,
    }).reason,
    "DENIED_ACTION_RESTRICTED",
  );
});

test("preserves existing privacy vault boundary against custom permissions, designations, and non-owners", () => {
  const vicePrincipal = makeActor({
    role: "SCHOOL_ADMIN",
    designation: "Vice Principal",
    isPrivacyAuthority: false,
  });
  const fakePrincipal = makeActor({
    role: "SCHOOL_ADMIN",
    designation: "Principal",
    isPrivacyAuthority: false,
  });
  const principal = makeActor({
    role: "SCHOOL_ADMIN",
    designation: "Director",
    isPrivacyAuthority: true,
  });
  const superAdmin = makeActor({
    role: "SUPER_ADMIN",
    designation: "Platform Owner",
    isPrivacyAuthority: true,
  });

  assert.equal(
    evaluateAuthorization({ actor: vicePrincipal, requireVaultOwner: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
  assert.equal(
    evaluateAuthorization({ actor: fakePrincipal, requireVaultOwner: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
  assert.equal(
    evaluateAuthorization({ actor: superAdmin, requireVaultOwner: true }).reason,
    "DENIED_PRIVACY_AUTHORITY",
  );
  assert.equal(
    evaluateAuthorization({ actor: principal, requireVaultOwner: true }).allowed,
    true,
  );
});
