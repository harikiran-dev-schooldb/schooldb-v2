import assert from "node:assert/strict";
import test from "node:test";

import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import {
  isSameTenant,
  isSelfOwnedResource,
  isStudentAccessibleToSelfService,
  isSupportTicketVisibleToActor,
  isTeacherAssignedToClassSection,
} from "../src/lib/authorization/scopes.ts";
import type { AuthorizationActor } from "../src/lib/authorization/types.ts";

function makeActor(overrides: Partial<AuthorizationActor> = {}): AuthorizationActor {
  return {
    userId: "user-1",
    isUserActive: true,
    membershipId: "mem-1",
    isMembershipActive: true,
    schoolId: "school-a",
    role: "SCHOOL_ADMIN",
    designation: "School Administrator",
    customPermissionsEnabled: false,
    permissions: [],
    school: { routeAccessRestricted: false, allowedRoutes: [] },
    ...overrides,
  };
}

test("PV-01: denies cross-school resource access for school staff and admins", () => {
  const schoolAdmin = makeActor({ role: "SCHOOL_ADMIN", schoolId: "school-a" });
  const decision = evaluateAuthorization({
    actor: schoolAdmin,
    strictRoles: ["SCHOOL_ADMIN"],
    resource: { schoolId: "school-b" },
  });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) {
    assert.equal(decision.reason, "DENIED_CROSS_TENANT");
  }

  // SUPER_ADMIN is also denied cross-tenant unless allowPlatformCrossTenant is explicitly true
  const superAdmin = makeActor({ role: "SUPER_ADMIN", schoolId: "school-a" });
  assert.equal(
    evaluateAuthorization({
      actor: superAdmin,
      strictRoles: ["SUPER_ADMIN"],
      resource: { schoolId: "school-b" },
    }).reason,
    "DENIED_CROSS_TENANT",
  );

  // Explicit platform cross-tenant workflow is allowed only for SUPER_ADMIN
  assert.equal(
    evaluateAuthorization({
      actor: superAdmin,
      strictRoles: ["SUPER_ADMIN"],
      resource: { schoolId: "school-b" },
      allowPlatformCrossTenant: true,
    }).allowed,
    true,
  );
  assert.equal(
    evaluateAuthorization({
      actor: schoolAdmin,
      strictRoles: ["SCHOOL_ADMIN"],
      resource: { schoolId: "school-b" },
      allowPlatformCrossTenant: true,
    }).reason,
    "DENIED_CROSS_TENANT",
  );
});

test("PV-02: enforces Support Android ticket visibility across schools and assignees", () => {
  const staffActor = { schoolId: "school-a", userId: "staff-1", isAdmin: false };
  const adminActor = { schoolId: "school-a", userId: "admin-1", isAdmin: true };

  // Same school, created by or assigned to staff -> visible
  assert.equal(
    isSupportTicketVisibleToActor(staffActor, {
      schoolId: "school-a",
      createdById: "staff-1",
      assignedToId: null,
    }),
    true,
  );
  assert.equal(
    isSupportTicketVisibleToActor(staffActor, {
      schoolId: "school-a",
      createdById: "other-user",
      assignedToId: "staff-1",
    }),
    true,
  );

  // Same school, unrelated staff ticket -> denied for non-admin, allowed for support admin
  const unrelatedTicket = {
    schoolId: "school-a",
    createdById: "other-1",
    assignedToId: "other-2",
  };
  assert.equal(isSupportTicketVisibleToActor(staffActor, unrelatedTicket), false);
  assert.equal(isSupportTicketVisibleToActor(adminActor, unrelatedTicket), true);

  // Cross-school ticket -> denied even for support admin
  assert.equal(
    isSupportTicketVisibleToActor(adminActor, {
      schoolId: "school-b",
      createdById: "admin-1",
      assignedToId: "admin-1",
    }),
    false,
  );
});

test("PV-03: enforces Parent linked-children and Student self-only isolation", () => {
  const parentAccessible = [{ id: "student-1" }, { id: "student-2" }];
  assert.equal(isStudentAccessibleToSelfService(parentAccessible, "student-1"), true);
  assert.equal(isStudentAccessibleToSelfService(parentAccessible, "student-999"), false);
  assert.equal(isStudentAccessibleToSelfService(parentAccessible, ""), false);

  const studentSelf = [{ id: "student-1" }];
  assert.equal(isStudentAccessibleToSelfService(studentSelf, "student-1"), true);
  assert.equal(isStudentAccessibleToSelfService(studentSelf, "student-2"), false);

  // Self-service roles cannot enter operational workspace
  for (const role of ["PARENT", "STUDENT"] as const) {
    assert.equal(
      evaluateAuthorization({
        actor: makeActor({ role }),
        requireOperationalRole: true,
      }).reason,
      "DENIED_NON_OPERATIONAL_ROLE",
    );
  }
});

test("enforces teacher class/section assignment and self-owned resource scope helpers", () => {
  const assignments = [
    { academicYearId: "ay-1", classId: "class-1", sectionId: "sec-a" },
  ];
  assert.equal(
    isTeacherAssignedToClassSection(assignments, {
      academicYearId: "ay-1",
      classId: "class-1",
      sectionId: "sec-a",
    }),
    true,
  );
  assert.equal(
    isTeacherAssignedToClassSection(assignments, {
      academicYearId: "ay-1",
      classId: "class-1",
      sectionId: "sec-b",
    }),
    false,
  );
  assert.equal(isSameTenant("school-a", "school-b"), false);
  assert.equal(isSameTenant("school-a", "school-a"), true);
  assert.equal(isSelfOwnedResource("user-1", "user-1"), true);
  assert.equal(isSelfOwnedResource("user-1", "user-2"), false);
});
