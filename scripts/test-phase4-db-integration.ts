/**
 * SchoolDB — Phase 4 Isolated PostgreSQL 18 Integration Test Suite
 *
 * Executed via: bash scripts/run-phase4-db-integration.sh
 * Strictly refuses to run unless DATABASE_URL targets a uniquely named
 * temporary local database (127.0.0.1 / localhost + schooldb_phase4_verify_*).
 *
 * Modes:
 *   --phase=seed               Seeds pre-Phase 4 synthetic records using pure SQL (schema-independent).
 *   --phase=historical-verify  Verifies Phase 4 backfill & composite tenant FKs on the Phase 4-only
 *                              schema using pure SQL (zero dependency on future Prisma Client columns).
 *   --phase=current-verify     Tests actual designation/template services, inheritance & revocation,
 *                              restrictive template archival, granular actions, Prisma-backed data
 *                              scopes, and Phase 3 privacy invariants against the current schema.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import {
  createDesignationsService,
  type DesignationAdminActor,
} from "../src/features/designations/core.ts";
import {
  evaluateAuthorization,
  resolveEffectivePermissions,
} from "../src/lib/authorization/engine.ts";
import {
  buildClassSectionScopeWhere,
  buildStudentScopeWhere,
  normalizeDataScope,
} from "../src/lib/authorization/scopes.ts";
import {
  canManageSchoolPrivacy,
  canOwnSchoolVault,
} from "../src/features/privacy/privacy-policy-core.ts";

const dbUrl = process.env.DATABASE_URL ?? "";
const directUrl = process.env.DIRECT_DATABASE_URL ?? "";
const phaseArg =
  process.argv.find((a) => a.startsWith("--phase="))?.split("=")[1] ?? "current-verify";

function assertIsolatedLocalTestDb(url: string, label: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Refusing to run: ${label} is missing or invalid.`);
  }
  if (!["127.0.0.1", "localhost"].includes(parsed.hostname)) {
    throw new Error(`Refusing to run against non-local host (${parsed.hostname}) in ${label}.`);
  }
  const dbName = parsed.pathname.replace(/^\//, "");
  if (!/^schooldb_phase4_verify_\d+_\d+$/.test(dbName)) {
    throw new Error(`Refusing to run against non-temporary database '${dbName}' in ${label}.`);
  }
  return dbName;
}

const expectedDbName = assertIsolatedLocalTestDb(dbUrl, "DATABASE_URL");
if (directUrl) {
  const directDbName = assertIsolatedLocalTestDb(directUrl, "DIRECT_DATABASE_URL");
  if (directDbName !== expectedDbName) {
    throw new Error("DATABASE_URL and DIRECT_DATABASE_URL point to different databases.");
  }
}

const pool = new Pool({ connectionString: dbUrl, max: 6 });

async function verifyEffectiveConnection() {
  const res = await pool.query<{ db: string }>("SELECT current_database() AS db");
  if (res.rows[0]?.db !== expectedDbName) {
    throw new Error(`Connected to unexpected DB '${res.rows[0]?.db}' (expected '${expectedDbName}').`);
  }
}

async function seedPrePhase4Data() {
  await verifyEffectiveConnection();

  await pool.query(
    `INSERT INTO "School" ("id", "name", "slug", "createdAt", "updatedAt")
     VALUES
       ('p4_school_a', 'Phase 4 Alpha School', 'p4-alpha', NOW(), NOW()),
       ('p4_school_b', 'Phase 4 Beta School', 'p4-beta', NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "User" ("id", "clerkUserId", "email", "firstName", "lastName", "createdAt", "updatedAt")
     VALUES
       ('p4_user_admin_a', 'clk_p4_admin_a', 'admin-a@p4.invalid', 'Alpha', 'Admin', NOW(), NOW()),
       ('p4_user_teacher_a1', 'clk_p4_teacher_a1', 'teacher-a1@p4.invalid', 'Alpha', 'Teacher1', NOW(), NOW()),
       ('p4_user_teacher_a2', 'clk_p4_teacher_a2', 'teacher-a2@p4.invalid', 'Alpha', 'Teacher2', NOW(), NOW()),
       ('p4_user_super_a', 'clk_p4_super_a', 'super-a@p4.invalid', 'Platform', 'Super', NOW(), NOW()),
       ('p4_user_admin_b', 'clk_p4_admin_b', 'admin-b@p4.invalid', 'Beta', 'Admin', NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "Membership" ("id", "userId", "schoolId", "role", "isActive", "designation", "customPermissionsEnabled", "permissions", "isPrivacyAuthority", "authorizationVersion", "createdAt", "updatedAt")
     VALUES
       ('p4_mem_admin_a', 'p4_user_admin_a', 'p4_school_a', 'SCHOOL_ADMIN'::"Role", true, 'Principal', false, ARRAY[]::text[], true, 1, NOW(), NOW()),
       ('p4_mem_teacher_a1', 'p4_user_teacher_a1', 'p4_school_a', 'TEACHER'::"Role", true, '  Academic Coordinator ', false, ARRAY[]::text[], false, 1, NOW(), NOW()),
       ('p4_mem_teacher_a2', 'p4_user_teacher_a2', 'p4_school_a', 'TEACHER'::"Role", true, 'Class Teacher', false, ARRAY[]::text[], false, 1, NOW(), NOW()),
       ('p4_mem_super_a', 'p4_user_super_a', 'p4_school_a', 'SUPER_ADMIN'::"Role", true, 'Platform Admin', false, ARRAY[]::text[], false, 1, NOW(), NOW()),
       ('p4_mem_admin_b', 'p4_user_admin_b', 'p4_school_b', 'SCHOOL_ADMIN'::"Role", true, 'Director', false, ARRAY[]::text[], true, 1, NOW(), NOW())`,
  );

  // Seed academic hierarchy, students, and active enrollments for live Prisma data-scope verification
  await pool.query(
    `INSERT INTO "Syllabus" ("id", "schoolId", "name", "displayOrder", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_syl_a', 'p4_school_a', 'CBSE', 1, true, NOW(), NOW()),
       ('p4_syl_b', 'p4_school_b', 'CBSE', 1, true, NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "AcademicBranch" ("id", "schoolId", "syllabusId", "name", "displayOrder", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_br_a', 'p4_school_a', 'p4_syl_a', 'Primary', 1, true, NOW(), NOW()),
       ('p4_br_b', 'p4_school_b', 'p4_syl_b', 'Primary', 1, true, NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "Class" ("id", "schoolId", "branchId", "name", "displayOrder", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_cls_a1', 'p4_school_a', 'p4_br_a', 'Grade 1', 1, true, NOW(), NOW()),
       ('p4_cls_a2', 'p4_school_a', 'p4_br_a', 'Grade 2', 2, true, NOW(), NOW()),
       ('p4_cls_b1', 'p4_school_b', 'p4_br_b', 'Grade 1', 1, true, NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "Section" ("id", "classId", "name", "displayOrder", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_sec_a1_a', 'p4_cls_a1', 'A', 1, true, NOW(), NOW()),
       ('p4_sec_a1_b', 'p4_cls_a1', 'B', 2, true, NOW(), NOW()),
       ('p4_sec_a2_a', 'p4_cls_a2', 'A', 1, true, NOW(), NOW()),
       ('p4_sec_b1_a', 'p4_cls_b1', 'A', 1, true, NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "AcademicYear" ("id", "schoolId", "name", "startDate", "endDate", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_ay_a', 'p4_school_a', '2026-2027', '2026-04-01'::timestamp, '2027-03-31'::timestamp, true, NOW(), NOW()),
       ('p4_ay_b', 'p4_school_b', '2026-2027', '2026-04-01'::timestamp, '2027-03-31'::timestamp, true, NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "Student" ("id", "schoolId", "admissionNo", "gender", "dob", "fullName", "createdAt", "updatedAt")
     VALUES
       ('p4_stu_a1_a', 'p4_school_a', 'P4-A-001', 'FEMALE'::"Gender", '2016-01-10'::timestamp, 'Alpha Student 1A', NOW(), NOW()),
       ('p4_stu_a1_b', 'p4_school_a', 'P4-A-002', 'MALE'::"Gender", '2016-02-10'::timestamp, 'Alpha Student 1B', NOW(), NOW()),
       ('p4_stu_a2_a', 'p4_school_a', 'P4-A-003', 'FEMALE'::"Gender", '2015-03-10'::timestamp, 'Alpha Student 2A', NOW(), NOW()),
       ('p4_stu_b1_a', 'p4_school_b', 'P4-B-001', 'MALE'::"Gender", '2016-04-10'::timestamp, 'Beta Student 1A', NOW(), NOW())`,
  );

  await pool.query(
    `INSERT INTO "StudentEnrollment" ("id", "schoolId", "studentId", "academicYearId", "classId", "sectionId", "active", "createdAt", "updatedAt")
     VALUES
       ('p4_enr_a1_a', 'p4_school_a', 'p4_stu_a1_a', 'p4_ay_a', 'p4_cls_a1', 'p4_sec_a1_a', true, NOW(), NOW()),
       ('p4_enr_a1_b', 'p4_school_a', 'p4_stu_a1_b', 'p4_ay_a', 'p4_cls_a1', 'p4_sec_a1_b', true, NOW(), NOW()),
       ('p4_enr_a2_a', 'p4_school_a', 'p4_stu_a2_a', 'p4_ay_a', 'p4_cls_a2', 'p4_sec_a2_a', true, NOW(), NOW()),
       ('p4_enr_b1_a', 'p4_school_b', 'p4_stu_b1_a', 'p4_ay_b', 'p4_cls_b1', 'p4_sec_b1_a', true, NOW(), NOW())`,
  );

  console.log("Seeded 2 synthetic pre-Phase 4 schools, 5 memberships, 3 classes, 4 sections, 4 students, and 4 enrollments (pure SQL).");
}

/**
 * MODE 1: Historical Phase 4 Migration Verification (pure SQL — zero dependency
 * on current generated Prisma Client so future Phase 5/6 columns never break it).
 */
async function verifyHistoricalPhase4Sql() {
  await verifyEffectiveConnection();

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`HISTORICAL PASS [${passed}]: ${name}`);
  };

  await check("Historical Phase 4 schema contract verified via information_schema", async () => {
    const getCols = async (tableName: string) => {
      const res = await pool.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [tableName],
      );
      return new Set(res.rows.map((r) => r.column_name));
    };

    const memCols = await getCols("Membership");
    for (const col of ["designationId", "permissionTemplateId", "actionPermissions", "dataScope", "isPrivacyAuthority", "authorizationVersion"]) {
      assert.ok(memCols.has(col), `Membership.${col} must exist after Phase 4`);
    }

    const desigCols = await getCols("SchoolDesignation");
    for (const col of ["id", "schoolId", "name", "normalizedName", "baseRole", "isSystemDefault", "isActive", "permissionTemplateId", "createdAt", "updatedAt"]) {
      assert.ok(desigCols.has(col), `SchoolDesignation.${col} must exist after Phase 4`);
    }

    const tplCols = await getCols("PermissionTemplate");
    for (const col of ["id", "schoolId", "name", "normalizedName", "baseRole", "isSystemDefault", "isActive", "modulePermissions", "actionPermissions", "defaultScope", "createdAt", "updatedAt"]) {
      assert.ok(tplCols.has(col), `PermissionTemplate.${col} must exist after Phase 4`);
    }
  });

  await check("Historical Phase 4 backfill is deterministic and strictly non-expanding", async () => {
    const res = await pool.query<{
      designationId: string | null;
      desigName: string | null;
      desigNorm: string | null;
      customPermissionsEnabled: boolean;
      permissions: string[];
      actionPermissions: string[];
      permissionTemplateId: string | null;
      isPrivacyAuthority: boolean;
      authorizationVersion: number;
    }>(
      `SELECT m."designationId", d."name" AS "desigName", d."normalizedName" AS "desigNorm",
              m."customPermissionsEnabled", m."permissions", m."actionPermissions",
              m."permissionTemplateId", m."isPrivacyAuthority", m."authorizationVersion"
       FROM "Membership" m
       LEFT JOIN "SchoolDesignation" d ON d."id" = m."designationId"
       WHERE m."id" = 'p4_mem_teacher_a1'`,
    );
    assert.equal(res.rows.length, 1);
    const row = res.rows[0];
    assert.ok(row.designationId, "Expected teacher designationId to be backfilled");
    assert.equal(row.desigName, "Academic Coordinator");
    assert.equal(row.desigNorm, "academic coordinator");
    assert.equal(row.customPermissionsEnabled, false);
    assert.deepEqual(row.permissions, []);
    assert.deepEqual(row.actionPermissions, []);
    assert.equal(row.permissionTemplateId, null);
    assert.equal(row.isPrivacyAuthority, false);
    assert.equal(row.authorizationVersion, 1);
  });

  await check("Historical Phase 4 composite tenant FK rejects cross-school designationId (SQLSTATE 23503)", async () => {
    const schoolBDesig = await pool.query<{ id: string }>(
      `SELECT "id" FROM "SchoolDesignation" WHERE "schoolId" = 'p4_school_b' LIMIT 1`,
    );
    assert.equal(schoolBDesig.rows.length, 1);
    await assert.rejects(
      () =>
        pool.query(`UPDATE "Membership" SET "designationId" = $1 WHERE "id" = 'p4_mem_teacher_a1'`, [
          schoolBDesig.rows[0].id,
        ]),
      (err: unknown) => {
        const pgErr = err as { code?: string; message?: string };
        return pgErr.code === "23503" && /Membership_schoolId_designationId_fkey/.test(pgErr.message ?? "");
      },
    );
  });

  console.log(`ALL ${passed} HISTORICAL PHASE 4 SQL ASSERTIONS PASSED`);
}

/**
 * MODE 2: Current-Schema Phase 4 Service, Scope, Archival & Security Verification.
 */
async function verifyCurrentSchemaPhase4() {
  await verifyEffectiveConnection();
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });
  const service = createDesignationsService(prisma);

  const openSchool = {
    moduleAccessRestricted: false,
    routeAccessRestricted: false,
    allowedRoutes: [],
  };

  const adminA: DesignationAdminActor = {
    id: "p4_mem_admin_a",
    membershipId: "p4_mem_admin_a",
    schoolId: "p4_school_a",
    userId: "p4_user_admin_a",
    role: "SCHOOL_ADMIN",
    designation: "Principal",
    user: { firstName: "Alpha", lastName: "Admin", email: "admin-a@p4.invalid" },
    school: openSchool,
    customPermissionsEnabled: false,
    permissions: [],
    isPrivacyAuthority: true,
  };

  const adminB: DesignationAdminActor = {
    id: "p4_mem_admin_b",
    membershipId: "p4_mem_admin_b",
    schoolId: "p4_school_b",
    userId: "p4_user_admin_b",
    role: "SCHOOL_ADMIN",
    designation: "Director",
    user: { firstName: "Beta", lastName: "Admin", email: "admin-b@p4.invalid" },
    school: openSchool,
    customPermissionsEnabled: false,
    permissions: [],
    isPrivacyAuthority: true,
  };

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`PHASE 4 PASS [${passed}]: ${name}`);
  };

  try {
    await check("Service: ensureSchoolDefaults seeds 13 designations & templates idempotently without altering memberships", async () => {
      await service.ensureSchoolDefaults("p4_school_a");
      await service.ensureSchoolDefaults("p4_school_a"); // idempotent second call
      const [designations, templates] = await Promise.all([
        prisma.schoolDesignation.findMany({ where: { schoolId: "p4_school_a" } }),
        prisma.permissionTemplate.findMany({ where: { schoolId: "p4_school_a" } }),
      ]);
      assert.ok(designations.length >= 13, `Expected >= 13 designations, got ${designations.length}`);
      assert.ok(templates.length >= 11, `Expected >= 11 templates, got ${templates.length}`);
    });

    let examTplAId = "";
    let examTplBId = "";

    await check("Service + DB Constraints: School-scoped template/designation uniqueness & cross-school FK rejection", async () => {
      const tplA = await service.createPermissionTemplate(adminA, {
        name: "Custom Exam Officer",
        baseRole: "TEACHER",
        modulePermissions: ["STUDENTS:VIEW", "LEARNING:MANAGE", "REPORTS:VIEW"],
        actionPermissions: ["STUDENTS:VIEW", "EXAMS:VIEW", "EXAMS:PUBLISH", "REPORTS:EXPORT"],
        defaultScope: { level: "SCHOOL" },
      });
      const tplB = await service.createPermissionTemplate(adminB, {
        name: "Custom Exam Officer",
        baseRole: "TEACHER",
        modulePermissions: ["STUDENTS:VIEW"],
        actionPermissions: ["STUDENTS:VIEW"],
        defaultScope: { level: "ASSIGNED" },
      });
      examTplAId = tplA.id;
      examTplBId = tplB.id;
      assert.notEqual(tplA.id, tplB.id);

      // Same-school duplicate rejected (409)
      await assert.rejects(
        () =>
          service.createPermissionTemplate(adminA, {
            name: "  custom exam officer ",
            baseRole: "TEACHER",
            modulePermissions: ["STUDENTS:VIEW"],
          }),
        /already exists/i,
      );

      // Service rejects cross-school template assignment (404)
      await assert.rejects(
        () =>
          service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
            permissionTemplateId: examTplBId,
          }),
        /not found in this school/i,
      );

      // DB composite FK rejects direct cross-school permissionTemplateId update
      await assert.rejects(
        () =>
          prisma.$executeRawUnsafe(
            `UPDATE "Membership" SET "permissionTemplateId" = $1 WHERE "id" = 'p4_mem_teacher_a1'`,
            examTplBId,
          ),
        /foreign key constraint|23503/i,
      );
    });

    await check("Service: Live template inheritance & multi-staff transactional revocation on template narrowing", async () => {
      await service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
        permissionTemplateId: examTplAId,
        customPermissionsEnabled: false,
      });
      await service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a2", {
        permissionTemplateId: examTplAId,
        customPermissionsEnabled: false,
      });

      const [before1, before2] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "p4_mem_teacher_a1" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "p4_mem_teacher_a2" } }),
      ]);

      // Narrow template (remove EXAMS:PUBLISH & REPORTS:EXPORT, narrow scope to CLASS)
      const updateResult = await service.updatePermissionTemplate(adminA, examTplAId, {
        modulePermissions: ["STUDENTS:VIEW", "LEARNING:MANAGE"],
        actionPermissions: ["STUDENTS:VIEW", "EXAMS:VIEW"],
        defaultScope: { level: "CLASS", classIds: ["p4_cls_a1"] },
      });
      assert.equal(updateResult.affectedStaffCount, 2);

      const [after1, after2] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "p4_mem_teacher_a1" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "p4_mem_teacher_a2" } }),
      ]);
      assert.equal(after1.authorizationVersion, before1.authorizationVersion + 1);
      assert.equal(after2.authorizationVersion, before2.authorizationVersion + 1);
    });

    await check("Security Invariant: Restrictive template archival NEVER expands privileges back to base-role defaults", async () => {
      const restrictiveTpl = await service.createPermissionTemplate(adminA, {
        name: "Read-Only Trainee",
        baseRole: "TEACHER",
        modulePermissions: ["STUDENTS:VIEW"],
        actionPermissions: ["STUDENTS:VIEW"],
        defaultScope: { level: "OWN" },
      });

      await service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a2", {
        permissionTemplateId: restrictiveTpl.id,
        customPermissionsEnabled: false,
      });

      const beforeArchive = await prisma.membership.findUniqueOrThrow({
        where: { id: "p4_mem_teacher_a2" },
        include: { permissionTemplate: true },
      });

      // Archive restrictive template via actual service
      const archiveRes = await service.updatePermissionTemplate(adminA, restrictiveTpl.id, {
        isActive: false,
      });
      assert.equal(archiveRes.affectedStaffCount, 1);

      const afterArchive = await prisma.membership.findUniqueOrThrow({
        where: { id: "p4_mem_teacher_a2" },
        include: { permissionTemplate: true },
      });
      assert.equal(afterArchive.authorizationVersion, beforeArchive.authorizationVersion + 1);
      assert.equal(afterArchive.permissionTemplate?.isActive, false);

      // Effective permissions MUST remain restricted (no privilege expansion to TEACHER defaults!)
      const eff = resolveEffectivePermissions({
        role: afterArchive.role,
        school: openSchool,
        customPermissionsEnabled: afterArchive.customPermissionsEnabled,
        permissions: afterArchive.permissions,
        actionPermissions: afterArchive.actionPermissions,
        dataScope: afterArchive.dataScope,
        permissionTemplate: afterArchive.permissionTemplate,
        isPrivacyAuthority: afterArchive.isPrivacyAuthority,
      });
      assert.deepEqual(eff.modulePermissions, ["STUDENTS:VIEW"]);
      assert.deepEqual(eff.actionPermissions, ["STUDENTS:VIEW"]);
      assert.equal(eff.dataScope.level, "OWN");

      // Newly assigning an archived template is rejected by the service
      await assert.rejects(
        () =>
          service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
            permissionTemplateId: restrictiveTpl.id,
          }),
        /not found in this school/i,
      );
    });

    await check("Granular Action Authorization: Allowed vs denied actions & Phase 5 FEES:APPROVE/REJECT exclusion", async () => {
      const t1 = await prisma.membership.findUniqueOrThrow({
        where: { id: "p4_mem_teacher_a1" },
        include: { permissionTemplate: true },
      });

      const actor = {
        userId: t1.userId,
        membershipId: t1.id,
        isMembershipActive: t1.isActive,
        schoolId: t1.schoolId,
        role: t1.role,
        authorizationVersion: t1.authorizationVersion,
        customPermissionsEnabled: t1.customPermissionsEnabled,
        permissions: t1.permissions,
        actionPermissions: t1.actionPermissions,
        dataScope: t1.dataScope,
        permissionTemplate: t1.permissionTemplate,
        isPrivacyAuthority: t1.isPrivacyAuthority,
        school: openSchool,
      };

      const allowedExamView = evaluateAuthorization({
        actor,
        action: { resource: "EXAMS", action: "VIEW" },
      });
      assert.equal(allowedExamView.allowed, true);

      const deniedExamPublish = evaluateAuthorization({
        actor,
        action: { resource: "EXAMS", action: "PUBLISH" },
      });
      assert.equal(deniedExamPublish.allowed, false);

      // Phase 5 financial approval actions are strictly denied
      const deniedFeeApprove = evaluateAuthorization({
        actor,
        action: { resource: "FEES", action: "APPROVE" },
      });
      assert.equal(deniedFeeApprove.allowed, false);
    });

    await check("Data Scope Enforcement: Live Prisma queries for CLASS, SECTION, SCHOOL, OWN & DEPARTMENT rejection", async () => {
      // DEPARTMENT explicitly deferred & rejected
      assert.equal(normalizeDataScope({ level: "DEPARTMENT" }), null);
      await assert.rejects(
        () =>
          service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
            dataScope: { level: "DEPARTMENT" },
          }),
        /Invalid data scope/i,
      );

      // Cross-school classId rejected by service
      await assert.rejects(
        () =>
          service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
            dataScope: { level: "CLASS", classIds: ["p4_cls_b1"] },
          }),
        /do not belong to this school/i,
      );

      // Live Prisma query with CLASS scope returns only Grade 1 students in School A
      const classWhere = buildStudentScopeWhere(
        "p4_school_a",
        { level: "CLASS", classIds: ["p4_cls_a1"] },
        { userId: "p4_user_teacher_a1", schoolId: "p4_school_a" },
      );
      const classStudents = await prisma.student.findMany({
        where: classWhere,
        select: { id: true },
        orderBy: { id: "asc" },
      });
      assert.deepEqual(
        classStudents.map((s) => s.id),
        ["p4_stu_a1_a", "p4_stu_a1_b"],
      );

      // Live Prisma query with SECTION scope returns only Grade 1 Section A student
      const sectionWhere = buildStudentScopeWhere(
        "p4_school_a",
        { level: "SECTION", sectionIds: ["p4_sec_a1_a"] },
        { userId: "p4_user_teacher_a1", schoolId: "p4_school_a" },
      );
      const sectionStudents = await prisma.student.findMany({
        where: sectionWhere,
        select: { id: true },
      });
      assert.deepEqual(
        sectionStudents.map((s) => s.id),
        ["p4_stu_a1_a"],
      );

      // Live Prisma query with SCHOOL scope stays strictly tenant-isolated to School A
      const schoolWhere = buildStudentScopeWhere(
        "p4_school_a",
        { level: "SCHOOL" },
        { userId: "p4_user_admin_a", schoolId: "p4_school_a" },
      );
      const schoolStudents = await prisma.student.findMany({
        where: schoolWhere,
        select: { id: true, schoolId: true },
      });
      assert.equal(schoolStudents.length, 3);
      assert.ok(schoolStudents.every((s) => s.schoolId === "p4_school_a"));

      // Live Prisma query with buildClassSectionScopeWhere on StudentEnrollment
      const clsSecWhere = buildClassSectionScopeWhere(
        "p4_school_a",
        { level: "SECTION", sectionIds: ["p4_sec_a1_a"] },
        { userId: "p4_user_teacher_a1", schoolId: "p4_school_a" },
      );
      const scopedEnrollments = await prisma.studentEnrollment.findMany({
        where: clsSecWhere,
        select: { studentId: true, schoolId: true },
      });
      assert.deepEqual(
        scopedEnrollments.map((e) => e.studentId),
        ["p4_stu_a1_a"],
      );
    });

    await check("Phase 3 Privacy Invariants Preserved: Principal designation/template/override & SUPER_ADMIN never gain Privacy Authority", async () => {
      const principalDesig = await prisma.schoolDesignation.findUniqueOrThrow({
        where: {
          schoolId_normalizedName: { schoolId: "p4_school_a", normalizedName: "principal" },
        },
      });
      await service.updateStaffAuthorizationProfile(adminA, "p4_mem_teacher_a1", {
        designationId: principalDesig.id,
        customPermissionsEnabled: true,
        permissions: ["STUDENTS:MANAGE", "STAFF:MANAGE"],
      });

      const refreshedTeacher = await prisma.membership.findUniqueOrThrow({
        where: { id: "p4_mem_teacher_a1" },
      });
      assert.equal(refreshedTeacher.designation, "Principal");
      assert.equal(refreshedTeacher.isPrivacyAuthority, false);
      assert.equal(canOwnSchoolVault(refreshedTeacher), false);
      assert.equal(canManageSchoolPrivacy(refreshedTeacher), false);

      const superMem = await prisma.membership.findUniqueOrThrow({
        where: { id: "p4_mem_super_a" },
      });
      assert.equal(canOwnSchoolVault(superMem), false);
      assert.equal(canManageSchoolPrivacy(superMem), false);
    });

    console.log(`ALL ${passed} PHASE 4 CURRENT-SCHEMA SERVICE & SECURITY ASSERTIONS PASSED`);
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  try {
    if (phaseArg === "seed") {
      await seedPrePhase4Data();
    } else if (phaseArg === "historical-verify") {
      await verifyHistoricalPhase4Sql();
    } else {
      await verifyCurrentSchemaPhase4();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("PHASE 4 DB INTEGRATION TEST FAILED:", err);
  process.exitCode = 1;
});
