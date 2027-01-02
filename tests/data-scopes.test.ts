import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildClassSectionScopeWhere,
  buildStudentScopeWhere,
  DATA_SCOPE_LEVELS,
  DEFERRED_DATA_SCOPES,
  didScopeNarrow,
  isResourceInDataScope,
  normalizeDataScope,
} from "../src/lib/authorization/scopes.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import type { AuthorizationActor } from "../src/lib/authorization/types.ts";

const OPEN_SCHOOL = {
  moduleAccessRestricted: false,
  routeAccessRestricted: false,
  allowedRoutes: [],
};

describe("Phase 4: Schema-Backed Data Scopes", () => {
  it("supports only real schema-backed scopes and explicitly defers/rejects DEPARTMENT", () => {
    assert.deepEqual(DATA_SCOPE_LEVELS, ["OWN", "ASSIGNED", "CLASS", "SECTION", "SCHOOL"]);
    assert.deepEqual(DEFERRED_DATA_SCOPES, ["DEPARTMENT"]);
    assert.equal(normalizeDataScope({ level: "DEPARTMENT" }), null);
    assert.equal(normalizeDataScope({ level: "GLOBAL" }), null);
    assert.deepEqual(normalizeDataScope({ level: "class", classIds: ["c2", "c1", "c1"] }), {
      level: "CLASS",
      classIds: ["c1", "c2"],
    });
  });

  it("enforces OWN, ASSIGNED, CLASS, SECTION, SCHOOL and cross-tenant denial", () => {
    const ctx = {
      userId: "user_1",
      schoolId: "school_1",
      teacherAssignments: [
        { academicYearId: "ay_1", classId: "cls_1", sectionId: "sec_a" },
      ],
      linkedStudentIds: ["stu_child_1"],
    };

    // Cross-tenant always denied even under SCHOOL scope
    assert.equal(
      isResourceInDataScope({ level: "SCHOOL" }, ctx, { schoolId: "school_2", studentId: "stu_1" }),
      false,
    );

    // OWN scope
    assert.equal(
      isResourceInDataScope({ level: "OWN" }, ctx, { schoolId: "school_1", studentId: "stu_child_1" }),
      true,
    );
    assert.equal(
      isResourceInDataScope({ level: "OWN" }, ctx, { schoolId: "school_1", studentId: "stu_other" }),
      false,
    );

    // ASSIGNED scope
    assert.equal(
      isResourceInDataScope({ level: "ASSIGNED" }, ctx, {
        schoolId: "school_1",
        academicYearId: "ay_1",
        classId: "cls_1",
        sectionId: "sec_a",
      }),
      true,
    );
    assert.equal(
      isResourceInDataScope({ level: "ASSIGNED" }, ctx, {
        schoolId: "school_1",
        academicYearId: "ay_1",
        classId: "cls_2",
        sectionId: "sec_b",
      }),
      false,
    );

    // CLASS & SECTION scopes
    assert.equal(
      isResourceInDataScope({ level: "CLASS", classIds: ["cls_1"] }, ctx, {
        schoolId: "school_1",
        classId: "cls_1",
      }),
      true,
    );
    assert.equal(
      isResourceInDataScope({ level: "SECTION", sectionIds: ["sec_a"] }, ctx, {
        schoolId: "school_1",
        sectionId: "sec_b",
      }),
      false,
    );
  });

  it("builds tenant-anchored fail-closed Prisma where filters for Student and Class/Section queries", () => {
    const emptyCtx = { userId: "u1", schoolId: "s1", teacherAssignments: [] };
    assert.deepEqual(
      buildStudentScopeWhere("s1", { level: "ASSIGNED" }, emptyCtx),
      { schoolId: "s1", id: { in: [] } },
    );
    assert.deepEqual(
      buildStudentScopeWhere("s1", { level: "SCHOOL" }, emptyCtx),
      { schoolId: "s1" },
    );
    assert.deepEqual(
      buildClassSectionScopeWhere("s1", { level: "CLASS", classIds: ["c1"] }, emptyCtx),
      { schoolId: "s1", classId: { in: ["c1"] } },
    );
  });

  it("enforces dataScopeTarget inside evaluateAuthorization and detects scope narrowing", () => {
    assert.equal(
      didScopeNarrow({ level: "SCHOOL" }, { level: "CLASS", classIds: ["c1"] }),
      true,
    );
    assert.equal(
      didScopeNarrow({ level: "CLASS", classIds: ["c1", "c2"] }, { level: "CLASS", classIds: ["c1"] }),
      true,
    );
    assert.equal(
      didScopeNarrow({ level: "CLASS", classIds: ["c1"] }, { level: "SCHOOL" }),
      false,
    );

    const scopedTeacher: AuthorizationActor = {
      userId: "user_1",
      membershipId: "mem_1",
      isMembershipActive: true,
      schoolId: "school_1",
      role: "TEACHER",
      customPermissionsEnabled: true,
      permissions: ["STUDENTS:VIEW"],
      actionPermissions: ["STUDENTS:VIEW"],
      dataScope: { level: "CLASS", classIds: ["cls_1"] },
      school: OPEN_SCHOOL,
    };

    const allowed = evaluateAuthorization({
      actor: scopedTeacher,
      action: { resource: "STUDENTS", action: "VIEW" },
      dataScopeTarget: { schoolId: "school_1", classId: "cls_1" },
    });
    assert.equal(allowed.allowed, true);

    const denied = evaluateAuthorization({
      actor: scopedTeacher,
      action: { resource: "STUDENTS", action: "VIEW" },
      dataScopeTarget: { schoolId: "school_1", classId: "cls_99" },
    });
    assert.equal(denied.allowed, false);
    assert.equal(denied.reason, "DENIED_DATA_SCOPE");
  });
});
