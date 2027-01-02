/**
 * SchoolDB — Phase 3 Isolated PostgreSQL 18 Integration Test Suite
 *
 * Executed via: bash scripts/run-phase3-db-integration.sh
 * Strictly refuses to run unless DATABASE_URL targets a uniquely named
 * temporary local database (127.0.0.1 / localhost + schooldb_phase3_verify_*).
 *
 * Modes:
 *   --phase=seed               Seeds pre-Phase 3 synthetic records using pure SQL (schema-independent).
 *   --phase=historical-verify  Verifies Phase 3 backfill, constraints & triggers on the Phase 3-only
 *                              schema using pure SQL (zero dependency on current Prisma Client).
 *   --phase=current-verify     Runs all 16 Phase 3 security assertions against the current application
 *                              schema using the current generated Prisma Client and live services.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
import { revokeStaffAuthorizations } from "../src/lib/authorization/revocation.ts";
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
  if (!/^schooldb_phase3_verify_\d+_\d+$/.test(dbName)) {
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

async function seedPrePhase3Data() {
  await verifyEffectiveConnection();

  const schools = [
    ["s1", "Synth 1: Legit Principal + Vault", "synth-1"],
    ["s2", "Synth 2: Legit Principal, No Vault", "synth-2"],
    ["s3", "Synth 3: Multiple Active Principals", "synth-3"],
    ["s4", "Synth 4: Inactive Former + Active Principal", "synth-4"],
    ["s5", "Synth 5: Multi Approved Devices Same Owner", "synth-5"],
    ["s6", "Synth 6: Approved Devices Different Owners", "synth-6"],
    ["s7", "Synth 7: Conflicting Designation vs Device", "synth-7"],
    ["s8", "Synth 8: No Identifiable Authority", "synth-8"],
  ];
  for (const [id, name, slug] of schools) {
    await pool.query(
      `INSERT INTO "School" ("id", "name", "slug", "createdAt", "updatedAt") VALUES ($1, $2, $3, NOW(), NOW())`,
      [id, name, slug],
    );
  }

  for (let i = 1; i <= 16; i += 1) {
    await pool.query(
      `INSERT INTO "User" ("id", "clerkUserId", "email", "firstName", "lastName", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
      [`u${i}`, `clerk_synth_${i}`, `synth${i}@example.invalid`, "Synth", `User${i}`],
    );
  }

  const addMem = async (
    id: string,
    schoolId: string,
    userId: string,
    role: string,
    designation: string | null,
    isActive = true,
  ) => {
    await pool.query(
      `INSERT INTO "Membership" ("id", "schoolId", "userId", "role", "designation", "isActive", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4::"Role", $5, $6, NOW(), NOW())`,
      [id, schoolId, userId, role, designation, isActive],
    );
  };

  // S1: 1 active Principal + 1 VP + 1 Teacher + active Vault + 1 approved device + encrypted student data + recovery envelopes
  await addMem("m1_principal", "s1", "u1", "SCHOOL_ADMIN", "Principal", true);
  await addMem("m1_vp", "s1", "u2", "SCHOOL_ADMIN", "Vice Principal", true);
  await addMem("m1_teacher", "s1", "u3", "TEACHER", "Teacher", true);
  await addMem("m1_super", "s1", "u16", "SUPER_ADMIN", "Platform Admin", true);

  await pool.query(
    `INSERT INTO "SchoolVault" ("schoolId", "status", "algorithm", "formatVersion", "activeKeyVersion", "keyVerifier", "createdAt", "updatedAt")
     VALUES ('s1', 'ACTIVE', 'AES-256-GCM', 1, 1, 'verifier-s1-v1', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultKeyVersion" ("id", "schoolId", "category", "version", "status", "keyVerifier", "createdAt")
     VALUES ('vk_s1_1', 's1', 'CONTACT', 1, 'ACTIVE', 'verifier-s1-v1', NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultDevice" ("id", "schoolId", "userId", "name", "platform", "publicKeyJwk", "publicKeyFingerprint", "status", "createdAt", "updatedAt")
     VALUES ('vd_s1_1', 's1', 'u1', 'Principal Laptop', 'WEB', '{"kty":"RSA"}', 'fp-s1-1', 'APPROVED', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultDeviceKeyEnvelope" ("id", "schoolId", "deviceId", "keyVersionId", "wrappedKey", "createdAt")
     VALUES ('vde_s1_1', 's1', 'vd_s1_1', 'vk_s1_1', 'WRAPPED_KEY_BYTES_S1_IMMUTABLE', NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultRecoveryEnvelope" ("id", "schoolId", "keyVersionId", "label", "ciphertext", "nonce", "salt", "verifiedAt", "createdAt")
     VALUES
       ('vre_s1_1', 's1', 'vk_s1_1', 'Primary Trustee', 'RECOVERY_CT_1_IMMUTABLE', 'nonce1', 'salt1', NOW(), NOW()),
       ('vre_s1_2', 's1', 'vk_s1_1', 'Secondary Trustee', 'RECOVERY_CT_2_IMMUTABLE', 'nonce2', 'salt2', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "Student" ("id", "schoolId", "admissionNo", "gender", "dob", "fullName", "createdAt", "updatedAt")
     VALUES ('stu_s1_1', 's1', 'ADM-S1-001', 'FEMALE', '2015-05-10', 'Synthetic Student 1', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "EncryptedStudentData" ("id", "schoolId", "studentId", "category", "ciphertext", "nonce", "keyVersion", "createdAt", "updatedAt")
     VALUES ('esd_s1_1', 's1', 'stu_s1_1', 'CONTACT', 'STUDENT_CONTACT_CT_IMMUTABLE', 'stu_nonce_1', 1, NOW(), NOW())`,
  );

  // S2: 1 active Principal, NO Vault
  await addMem("m2_principal", "s2", "u4", "SCHOOL_ADMIN", "Principal", true);
  await addMem("m2_accountant", "s2", "u5", "ACCOUNTANT", "Accountant", true);

  // S3: Multiple active Principal designations (ambiguous -> must NOT auto-assign)
  await addMem("m3_p1", "s3", "u6", "SCHOOL_ADMIN", "Principal", true);
  await addMem("m3_p2", "s3", "u7", "SCHOOL_ADMIN", "  PRINCIPAL ", true);

  // S4: Inactive former Principal + 1 active Principal
  await addMem("m4_former", "s4", "u8", "SCHOOL_ADMIN", "Principal", false);
  await addMem("m4_active", "s4", "u9", "SCHOOL_ADMIN", "Principal", true);

  // S5: Multiple approved VaultDevices belonging to the SAME active SCHOOL_ADMIN owner
  await addMem("m5_owner", "s5", "u10", "SCHOOL_ADMIN", "Director", true);
  await pool.query(
    `INSERT INTO "SchoolVault" ("schoolId", "status", "algorithm", "formatVersion", "activeKeyVersion", "keyVerifier", "createdAt", "updatedAt")
     VALUES ('s5', 'ACTIVE', 'AES-256-GCM', 1, 1, 'verifier-s5-v1', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultDevice" ("id", "schoolId", "userId", "name", "platform", "publicKeyJwk", "publicKeyFingerprint", "status", "createdAt", "updatedAt")
     VALUES
       ('vd_s5_1', 's5', 'u10', 'MacBook', 'WEB', '{"kty":"RSA"}', 'fp-s5-1', 'APPROVED', NOW(), NOW()),
       ('vd_s5_2', 's5', 'u10', 'iPad', 'WEB', '{"kty":"RSA"}', 'fp-s5-2', 'APPROVED', NOW(), NOW())`,
  );

  // S6: Approved VaultDevices belonging to DIFFERENT memberships (ambiguous -> must NOT auto-assign or fall back to designation)
  await addMem("m6_a", "s6", "u11", "SCHOOL_ADMIN", "Principal", true);
  await addMem("m6_b", "s6", "u12", "SCHOOL_ADMIN", "Vice Principal", true);
  await pool.query(
    `INSERT INTO "SchoolVault" ("schoolId", "status", "algorithm", "formatVersion", "activeKeyVersion", "keyVerifier", "createdAt", "updatedAt")
     VALUES ('s6', 'ACTIVE', 'AES-256-GCM', 1, 1, 'verifier-s6-v1', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultDevice" ("id", "schoolId", "userId", "name", "platform", "publicKeyJwk", "publicKeyFingerprint", "status", "createdAt", "updatedAt")
     VALUES
       ('vd_s6_1', 's6', 'u11', 'Dev A', 'WEB', '{"kty":"RSA"}', 'fp-s6-1', 'APPROVED', NOW(), NOW()),
       ('vd_s6_2', 's6', 'u12', 'Dev B', 'WEB', '{"kty":"RSA"}', 'fp-s6-2', 'APPROVED', NOW(), NOW())`,
  );

  // S7: Conflicting designation ('Principal' on u13) vs approved VaultDevice (on u14) -> must NOT auto-assign either
  await addMem("m7_designated", "s7", "u13", "SCHOOL_ADMIN", "Principal", true);
  await addMem("m7_device_holder", "s7", "u14", "SCHOOL_ADMIN", "Director", true);
  await pool.query(
    `INSERT INTO "SchoolVault" ("schoolId", "status", "algorithm", "formatVersion", "activeKeyVersion", "keyVerifier", "createdAt", "updatedAt")
     VALUES ('s7', 'ACTIVE', 'AES-256-GCM', 1, 1, 'verifier-s7-v1', NOW(), NOW())`,
  );
  await pool.query(
    `INSERT INTO "VaultDevice" ("id", "schoolId", "userId", "name", "platform", "publicKeyJwk", "publicKeyFingerprint", "status", "createdAt", "updatedAt")
     VALUES ('vd_s7_1', 's7', 'u14', 'Director Device', 'WEB', '{"kty":"RSA"}', 'fp-s7-1', 'APPROVED', NOW(), NOW())`,
  );

  // S8: No identifiable authority holder
  await addMem("m8_admin", "s8", "u15", "SCHOOL_ADMIN", "Administrator", true);

  console.log("Seeded 8 synthetic pre-Phase 3 school scenarios successfully (pure SQL).");
}

/**
 * MODE 1: Historical Phase 3 Migration Verification (pure SQL — zero dependency
 * on current generated Prisma Client so future Phase 4/5/6 columns never break it).
 */
async function verifyHistoricalPhase3Sql() {
  await verifyEffectiveConnection();

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`HISTORICAL PASS [${passed}]: ${name}`);
  };

  const getMembership = async (id: string) => {
    const res = await pool.query<{
      id: string;
      isPrivacyAuthority: boolean;
      authorizationVersion: number;
    }>(`SELECT "id", "isPrivacyAuthority", "authorizationVersion" FROM "Membership" WHERE "id" = $1`, [id]);
    assert.equal(res.rows.length, 1, `Expected membership ${id}`);
    return res.rows[0];
  };

  const getVaultOwner = async (schoolId: string) => {
    const res = await pool.query<{ ownerMembershipId: string | null }>(
      `SELECT "ownerMembershipId" FROM "SchoolVault" WHERE "schoolId" = $1`,
      [schoolId],
    );
    assert.equal(res.rows.length, 1, `Expected vault for ${schoolId}`);
    return res.rows[0].ownerMembershipId;
  };

  await check("Historical Phase 3 schema contract verified via information_schema (columns present/absent)", async () => {
    const getCols = async (tableName: string) => {
      const res = await pool.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [tableName],
      );
      return new Set(res.rows.map((r) => r.column_name));
    };

    const memCols = await getCols("Membership");
    assert.ok(memCols.has("isPrivacyAuthority"), "Membership.isPrivacyAuthority must exist after Phase 3");
    assert.ok(memCols.has("privacyAuthorityGrantedAt"), "Membership.privacyAuthorityGrantedAt must exist after Phase 3");
    assert.ok(memCols.has("privacyAuthorityGrantedBy"), "Membership.privacyAuthorityGrantedBy must exist after Phase 3");
    assert.ok(memCols.has("authorizationVersion"), "Membership.authorizationVersion must exist after Phase 3");
    assert.ok(!memCols.has("designationId"), "Phase 4 Membership.designationId must not exist during historical Phase 3 verification");
    assert.ok(!memCols.has("permissionTemplateId"), "Phase 4 Membership.permissionTemplateId must not exist during historical Phase 3 verification");

    const vaultCols = await getCols("SchoolVault");
    assert.ok(vaultCols.has("ownerMembershipId"), "SchoolVault.ownerMembershipId must exist after Phase 3");

    const authCols = await getCols("AuthenticationEvent");
    assert.ok(authCols.has("authorizationVersion"), "AuthenticationEvent.authorizationVersion must exist after Phase 3");

    const reqCols = await getCols("ContactAccessRequest");
    for (const col of ["id", "schoolId", "membershipId", "purpose", "scope", "status", "createdAt", "resolvedAt", "resolvedBy"]) {
      assert.ok(reqCols.has(col), `ContactAccessRequest.${col} must exist`);
    }
    assert.ok(!reqCols.has("updatedAt"), "ContactAccessRequest does not have updatedAt");

    const grantCols = await getCols("ContactAccessGrant");
    for (const col of ["id", "schoolId", "membershipId", "requestId", "scope", "approvedBy", "approvedAt", "expiresAt", "revokedAt", "revokedBy"]) {
      assert.ok(grantCols.has(col), `ContactAccessGrant.${col} must exist`);
    }
    assert.ok(!grantCols.has("createdAt") && !grantCols.has("updatedAt"), "ContactAccessGrant uses approvedAt rather than createdAt/updatedAt");
  });

  await check("Historical Backfill S1–S8 & immutable encrypted Vault records verified via SQL", async () => {
    assert.equal((await getMembership("m1_principal")).isPrivacyAuthority, true);
    assert.equal((await getMembership("m1_vp")).isPrivacyAuthority, false);
    assert.equal(await getVaultOwner("s1"), "m1_principal");

    const esd = await pool.query<{ ciphertext: string }>(
      `SELECT "ciphertext" FROM "EncryptedStudentData" WHERE "id" = 'esd_s1_1'`,
    );
    const vde = await pool.query<{ wrappedKey: string }>(
      `SELECT "wrappedKey" FROM "VaultDeviceKeyEnvelope" WHERE "id" = 'vde_s1_1'`,
    );
    const vres = await pool.query<{ ciphertext: string }>(
      `SELECT "ciphertext" FROM "VaultRecoveryEnvelope" WHERE "schoolId" = 's1' ORDER BY "id" ASC`,
    );
    assert.equal(esd.rows[0]?.ciphertext, "STUDENT_CONTACT_CT_IMMUTABLE");
    assert.equal(vde.rows[0]?.wrappedKey, "WRAPPED_KEY_BYTES_S1_IMMUTABLE");
    assert.deepEqual(
      vres.rows.map((r) => r.ciphertext),
      ["RECOVERY_CT_1_IMMUTABLE", "RECOVERY_CT_2_IMMUTABLE"],
    );

    assert.equal((await getMembership("m2_principal")).isPrivacyAuthority, true);
    assert.equal((await getMembership("m3_p1")).isPrivacyAuthority, false);
    assert.equal((await getMembership("m3_p2")).isPrivacyAuthority, false);
    assert.equal((await getMembership("m4_former")).isPrivacyAuthority, false);
    assert.equal((await getMembership("m4_active")).isPrivacyAuthority, true);
    assert.equal((await getMembership("m5_owner")).isPrivacyAuthority, true);
    assert.equal(await getVaultOwner("s5"), "m5_owner");
    assert.equal((await getMembership("m6_a")).isPrivacyAuthority, false);
    assert.equal((await getMembership("m6_b")).isPrivacyAuthority, false);
    assert.equal(await getVaultOwner("s6"), null);
    assert.equal((await getMembership("m7_designated")).isPrivacyAuthority, false);
    assert.equal((await getMembership("m7_device_holder")).isPrivacyAuthority, false);
    assert.equal(await getVaultOwner("s7"), null);
    assert.equal((await getMembership("m8_admin")).isPrivacyAuthority, false);
  });

  await check("Historical Phase 3 DB constraints (partial unique index, CHECK, composite FK, ON DELETE RESTRICT)", async () => {
    await assert.rejects(
      () => pool.query(`UPDATE "Membership" SET "isPrivacyAuthority" = true WHERE "id" = 'm1_vp'`),
      (err: unknown) => {
        const pgErr = err as { code?: string; message?: string };
        return pgErr.code === "23505" && /Membership_schoolId_active_privacy_authority_key/.test(pgErr.message ?? "");
      },
    );
    await assert.rejects(
      () => pool.query(`UPDATE "Membership" SET "isPrivacyAuthority" = true WHERE "id" = 'm1_super'`),
      (err: unknown) => {
        const pgErr = err as { code?: string; message?: string };
        return pgErr.code === "23514" && /Membership_privacy_authority_requires_school_admin_chk/.test(pgErr.message ?? "");
      },
    );
    await assert.rejects(
      () => pool.query(`UPDATE "SchoolVault" SET "ownerMembershipId" = 'm2_principal' WHERE "schoolId" = 's1'`),
      (err: unknown) => {
        const pgErr = err as { code?: string; message?: string };
        return pgErr.code === "23503" && /SchoolVault_schoolId_ownerMembershipId_fkey/.test(pgErr.message ?? "");
      },
    );
    await assert.rejects(
      () => pool.query(`DELETE FROM "Membership" WHERE "id" = 'm1_principal'`),
      (err: unknown) => {
        const pgErr = err as { code?: string; constraint?: string };
        // PostgreSQL may report restrict_violation rather than foreign_key_violation.
        return (pgErr.code === "23001" || pgErr.code === "23503") &&
          pgErr.constraint === "SchoolVault_schoolId_ownerMembershipId_fkey";
      },
    );
  });

  await check("Historical Phase 3 DB trigger allows active Privacy Authority (non-Principal Director) and rejects designation-only Principal", async () => {
    // Positive trigger test: S5 active Privacy Authority ('Director' m5_owner, matching SchoolVault.ownerMembershipId)
    await pool.query(
      `INSERT INTO "Membership" ("id", "schoolId", "userId", "role", "designation", "isActive", "contactAccessRequestsEnabled", "createdAt", "updatedAt")
       VALUES ('hist_s5_teacher', 's5', 'u3', 'TEACHER'::"Role", 'Teacher', true, true, NOW(), NOW())`,
    );
    await pool.query(
      `INSERT INTO "ContactAccessRequest" ("id", "schoolId", "membershipId", "purpose", "scope", "status", "resolvedBy", "resolvedAt", "createdAt")
       VALUES ('hist_s5_req', 's5', 'hist_s5_teacher', 'Historical positive trigger check', 'ASSIGNED_CLASSES'::"ContactAccessScope", 'APPROVED'::"ContactRequestStatus", 'm5_owner', NOW(), NOW())`,
    );
    await pool.query(
      `INSERT INTO "ContactAccessGrant" ("id", "schoolId", "membershipId", "requestId", "scope", "approvedBy", "approvedAt", "expiresAt")
       VALUES ('hist_s5_grant', 's5', 'hist_s5_teacher', 'hist_s5_req', 'ASSIGNED_CLASSES'::"ContactAccessScope", 'm5_owner', NOW(), NOW() + INTERVAL '1 hour')`,
    );
    await pool.query(
      `UPDATE "ContactAccessGrant" SET "revokedAt" = NOW(), "revokedBy" = 'm5_owner' WHERE "id" = 'hist_s5_grant'`,
    );

    // Negative trigger test: S7 designation-only Principal (m7_designated has isPrivacyAuthority = false)
    await pool.query(
      `INSERT INTO "Membership" ("id", "schoolId", "userId", "role", "designation", "isActive", "contactAccessRequestsEnabled", "createdAt", "updatedAt")
       VALUES ('hist_s7_teacher', 's7', 'u3', 'TEACHER'::"Role", 'Teacher', true, true, NOW(), NOW())`,
    );
    await pool.query(
      `INSERT INTO "ContactAccessRequest" ("id", "schoolId", "membershipId", "purpose", "scope", "status", "resolvedBy", "resolvedAt", "createdAt")
       VALUES ('hist_s7_req', 's7', 'hist_s7_teacher', 'Historical negative trigger check', 'ASSIGNED_CLASSES'::"ContactAccessScope", 'APPROVED'::"ContactRequestStatus", 'm7_designated', NOW(), NOW())`,
    );
    await assert.rejects(
      () =>
        pool.query(
          `INSERT INTO "ContactAccessGrant" ("id", "schoolId", "membershipId", "requestId", "scope", "approvedBy", "approvedAt", "expiresAt")
           VALUES ('hist_s7_grant', 's7', 'hist_s7_teacher', 'hist_s7_req', 'ASSIGNED_CLASSES'::"ContactAccessScope", 'm7_designated', NOW(), NOW() + INTERVAL '1 hour')`,
        ),
      (err: unknown) => {
        const pgErr = err as { code?: string; message?: string };
        return (
          pgErr.code === "23514" &&
          /Contact grant requires a matching approved request and active Privacy Authority/.test(pgErr.message ?? "")
        );
      },
    );

    // Clean up temporary historical trigger probe rows so Mode 2 starts from the exact seeded baseline
    await pool.query(`DELETE FROM "ContactAccessGrant" WHERE "id" = 'hist_s5_grant'`);
    await pool.query(`DELETE FROM "ContactAccessRequest" WHERE "id" IN ('hist_s5_req', 'hist_s7_req')`);
    await pool.query(`DELETE FROM "Membership" WHERE "id" IN ('hist_s5_teacher', 'hist_s7_teacher')`);
  });

  console.log(`ALL ${passed} HISTORICAL PHASE 3 SQL ASSERTIONS PASSED`);
}

/**
 * MODE 2: Current-Schema Phase 3 Regression Verification (runs all 16 original
 * Phase 3 security assertions against the current schema + Prisma Client + services).
 */
async function verifyCurrentSchemaRegression() {
  await verifyEffectiveConnection();
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`REGRESSION PASS [${passed}]: ${name}`);
  };

  try {
    // --- SECTION 3: Migration Backfill Security (all 8 school scenarios preserved across later migrations) ---
    await check("Backfill S1: Legit Principal + Vault backfilled AND encrypted data/envelopes unchanged", async () => {
      const [m, vp, vault, esd, vde, vres] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m1_principal" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "m1_vp" } }),
        prisma.schoolVault.findUniqueOrThrow({ where: { schoolId: "s1" } }),
        prisma.encryptedStudentData.findUniqueOrThrow({ where: { id: "esd_s1_1" } }),
        prisma.vaultDeviceKeyEnvelope.findUniqueOrThrow({ where: { id: "vde_s1_1" } }),
        prisma.vaultRecoveryEnvelope.findMany({ where: { schoolId: "s1" }, orderBy: { id: "asc" } }),
      ]);
      assert.equal(m.isPrivacyAuthority, true);
      assert.equal(vp.isPrivacyAuthority, false);
      assert.equal(vault.ownerMembershipId, "m1_principal");
      assert.equal(esd.ciphertext, "STUDENT_CONTACT_CT_IMMUTABLE");
      assert.equal(vde.wrappedKey, "WRAPPED_KEY_BYTES_S1_IMMUTABLE");
      assert.equal(vres.length, 2);
      assert.equal(vres[0].ciphertext, "RECOVERY_CT_1_IMMUTABLE");
      assert.equal(vres[1].ciphertext, "RECOVERY_CT_2_IMMUTABLE");
    });

    await check("Backfill S2: Legit Principal without Vault backfilled cleanly", async () => {
      const m = await prisma.membership.findUniqueOrThrow({ where: { id: "m2_principal" } });
      assert.equal(m.isPrivacyAuthority, true);
    });

    await check("Backfill S3: Multiple active Principals NOT auto-assigned", async () => {
      const [p1, p2] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m3_p1" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "m3_p2" } }),
      ]);
      assert.equal(p1.isPrivacyAuthority, false);
      assert.equal(p2.isPrivacyAuthority, false);
    });

    await check("Backfill S4: Inactive former Principal ignored; active Principal backfilled", async () => {
      const [former, active] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m4_former" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "m4_active" } }),
      ]);
      assert.equal(former.isPrivacyAuthority, false);
      assert.equal(active.isPrivacyAuthority, true);
    });

    await check("Backfill S5: Multiple approved Vault devices for SAME owner backfilled cleanly", async () => {
      const [owner, vault] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m5_owner" } }),
        prisma.schoolVault.findUniqueOrThrow({ where: { schoolId: "s5" } }),
      ]);
      assert.equal(owner.isPrivacyAuthority, true);
      assert.equal(vault.ownerMembershipId, "m5_owner");
    });

    await check("Backfill S6: Approved Vault devices for DIFFERENT owners NOT auto-assigned (no designation fallback)", async () => {
      const [a, b, vault] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m6_a" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "m6_b" } }),
        prisma.schoolVault.findUniqueOrThrow({ where: { schoolId: "s6" } }),
      ]);
      assert.equal(a.isPrivacyAuthority, false);
      assert.equal(b.isPrivacyAuthority, false);
      assert.equal(vault.ownerMembershipId, null);
    });

    await check("Backfill S7: Conflicting designation vs Vault device NOT auto-assigned", async () => {
      const [designated, holder, vault] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m7_designated" } }),
        prisma.membership.findUniqueOrThrow({ where: { id: "m7_device_holder" } }),
        prisma.schoolVault.findUniqueOrThrow({ where: { schoolId: "s7" } }),
      ]);
      assert.equal(designated.isPrivacyAuthority, false);
      assert.equal(holder.isPrivacyAuthority, false);
      assert.equal(vault.ownerMembershipId, null);
    });

    await check("Backfill S8: School without identifiable authority holder remains unbackfilled", async () => {
      const m = await prisma.membership.findUniqueOrThrow({ where: { id: "m8_admin" } });
      assert.equal(m.isPrivacyAuthority, false);
    });

    // --- SECTION 4: Database Constraints & Privacy Authority Consistency ---
    await check("DB Constraint: Partial unique index rejects second active Privacy Authority in same school", async () => {
      await assert.rejects(
        () => prisma.membership.update({ where: { id: "m1_vp" }, data: { isPrivacyAuthority: true } }),
        /Membership_schoolId_active_privacy_authority_key|Unique constraint|23505/,
      );
    });

    await check("DB Constraint: CHECK constraint rejects non-SCHOOL_ADMIN (SUPER_ADMIN/TEACHER) obtaining isPrivacyAuthority", async () => {
      await assert.rejects(
        () => prisma.membership.update({ where: { id: "m1_super" }, data: { isPrivacyAuthority: true } }),
        /Membership_privacy_authority_requires_school_admin_chk|23514/,
      );
      await assert.rejects(
        () => prisma.membership.update({ where: { id: "m1_teacher" }, data: { isPrivacyAuthority: true } }),
        /Membership_privacy_authority_requires_school_admin_chk|23514/,
      );
    });

    await check("DB Constraint: Composite FK rejects cross-school SchoolVault.ownerMembershipId & ON DELETE RESTRICT blocks deleting owner", async () => {
      await assert.rejects(
        () => prisma.schoolVault.update({ where: { schoolId: "s1" }, data: { ownerMembershipId: "m2_principal" } }),
        /SchoolVault_schoolId_ownerMembershipId_fkey|Foreign key|23503/,
      );
      await assert.rejects(
        () => prisma.membership.delete({ where: { id: "m1_principal" } }),
        /SchoolVault_schoolId_ownerMembershipId_fkey|Foreign key|23503/,
      );
    });

    await check("Runtime Policy: Designation-only Principal, inactive Principal, and SUPER_ADMIN are denied", async () => {
      assert.equal(canOwnSchoolVault({ role: "SCHOOL_ADMIN", designation: "Principal", isActive: true, isPrivacyAuthority: false }), false);
      assert.equal(canOwnSchoolVault({ role: "SCHOOL_ADMIN", designation: "Principal", isActive: false, isPrivacyAuthority: true }), false);
      assert.equal(canManageSchoolPrivacy({ role: "SUPER_ADMIN", isActive: true, isPrivacyAuthority: true }), false);
    });

    // --- SECTION 5: Database Trigger & Application Authorization Consistency for Contact Grants ---
    await check("DB Trigger + App Policy: Active Privacy Authority with non-Principal designation ('Director' in S5) can approve & revoke", async () => {
      const s5Teacher = await prisma.membership.create({
        data: { schoolId: "s5", userId: "u3", role: "TEACHER", designation: "Teacher", isActive: true, contactAccessRequestsEnabled: true },
      });
      const m5Owner = await prisma.membership.findUniqueOrThrow({ where: { id: "m5_owner" } });
      assert.equal(m5Owner.designation, "Director");
      assert.equal(m5Owner.isPrivacyAuthority, true);
      assert.equal(canOwnSchoolVault(m5Owner), true);
      assert.equal(canManageSchoolPrivacy(m5Owner), true);

      const approvedReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s5",
          membershipId: s5Teacher.id,
          purpose: "Parent attendance follow-up",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: m5Owner.id,
          resolvedAt: new Date(),
        },
      });
      const grant = await prisma.contactAccessGrant.create({
        data: {
          schoolId: "s5",
          membershipId: s5Teacher.id,
          requestId: approvedReq.id,
          scope: "ASSIGNED_CLASSES",
          approvedBy: m5Owner.id,
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });
      const revoked = await prisma.contactAccessGrant.update({
        where: { id: grant.id },
        data: { revokedAt: new Date(), revokedBy: m5Owner.id },
      });
      assert.ok(revoked.revokedAt !== null);
    });

    await check("DB Trigger Negative Tests: Unapproved request, mismatched requester/scope, designation-only Principal, SUPER_ADMIN, inactive authority, and cross-school approval are rejected (23514)", async () => {
      const pendingReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          purpose: "Pending request test",
          scope: "ASSIGNED_CLASSES",
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: "m1_teacher",
              requestId: pendingReq.id,
              scope: "ASSIGNED_CLASSES",
              approvedBy: "m1_principal",
              expiresAt: new Date(Date.now() + 3600_000),
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      const approvedS1Req = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          purpose: "Approved request for negative scope/requester tests",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m1_principal",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: "m1_vp",
              requestId: approvedS1Req.id,
              scope: "SELECTED",
              approvedBy: "m1_principal",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: "m1_teacher",
              requestId: approvedS1Req.id,
              scope: "SCHOOL_WIDE",
              approvedBy: "m1_principal",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      const s7Teacher = await prisma.membership.create({
        data: { schoolId: "s7", userId: "u3", role: "TEACHER", designation: "Teacher", isActive: true, contactAccessRequestsEnabled: true },
      });
      const m7Designated = await prisma.membership.findUniqueOrThrow({ where: { id: "m7_designated" } });
      assert.equal(canOwnSchoolVault(m7Designated), false);
      const s7Req = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s7",
          membershipId: s7Teacher.id,
          purpose: "Designation-only Principal test",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m7_designated",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s7",
              membershipId: s7Teacher.id,
              requestId: s7Req.id,
              scope: "ASSIGNED_CLASSES",
              approvedBy: "m7_designated",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      const m1Super = await prisma.membership.findUniqueOrThrow({ where: { id: "m1_super" } });
      assert.equal(canManageSchoolPrivacy(m1Super), false);
      const superReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          purpose: "Super admin approval attempt",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m1_super",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: "m1_teacher",
              requestId: superReq.id,
              scope: "ASSIGNED_CLASSES",
              approvedBy: "m1_super",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      const crossReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          purpose: "Cross-school approval attempt",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m2_principal",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: "m1_teacher",
              requestId: crossReq.id,
              scope: "ASSIGNED_CLASSES",
              approvedBy: "m2_principal",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      const s2Teacher = await prisma.membership.create({
        data: { schoolId: "s2", userId: "u3", role: "TEACHER", designation: "Teacher", isActive: true, contactAccessRequestsEnabled: true },
      });
      await prisma.membership.update({ where: { id: "m2_principal" }, data: { isActive: false } });
      const inactiveReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s2",
          membershipId: s2Teacher.id,
          purpose: "Inactive authority approval attempt",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m2_principal",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s2",
              membershipId: s2Teacher.id,
              requestId: inactiveReq.id,
              scope: "ASSIGNED_CLASSES",
              approvedBy: "m2_principal",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );
      await prisma.membership.update({ where: { id: "m2_principal" }, data: { isActive: true } });
    });

    // --- SECTION 6 & 7: authorizationVersion Enforcement & Revocation Atomicity ---
    await check("Revocation & authorizationVersion: Approved grant creation, transactional cascade, rollback atomicity, and stale session denial", async () => {
      const req = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          purpose: "Parent follow-up",
          scope: "ASSIGNED_CLASSES",
          status: "APPROVED",
          resolvedBy: "m1_principal",
          resolvedAt: new Date(),
        },
      });
      const grant = await prisma.contactAccessGrant.create({
        data: {
          schoolId: "s1",
          membershipId: "m1_teacher",
          requestId: req.id,
          scope: "ASSIGNED_CLASSES",
          approvedBy: "m1_principal",
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });
      const authEvent = await prisma.authenticationEvent.create({
        data: {
          schoolId: "s1",
          userId: "u3",
          method: "EMAIL_OTP",
          expiresAt: new Date(Date.now() + 900_000),
          authorizationVersion: 1,
        },
      });

      const actor = {
        schoolId: "s1",
        userId: "u1",
        role: "SCHOOL_ADMIN",
        designation: "Principal",
        user: { firstName: "Synth", lastName: "User1" },
      };

      await assert.rejects(async () => {
        await prisma.$transaction(async (tx) => {
          await revokeStaffAuthorizations(tx, {
            schoolId: "s1",
            targetMembershipId: "m1_teacher",
            targetUserId: "u3",
            reason: "STAFF_DEACTIVATED",
            actor,
          });
          throw new Error("FORCE_ROLLBACK");
        });
      }, /FORCE_ROLLBACK/);

      const afterRollback = await prisma.membership.findUniqueOrThrow({ where: { id: "m1_teacher" } });
      assert.equal(afterRollback.authorizationVersion, 1);

      await prisma.$transaction(async (tx) =>
        revokeStaffAuthorizations(tx, {
          schoolId: "s1",
          targetMembershipId: "m1_teacher",
          targetUserId: "u3",
          reason: "STAFF_DEACTIVATED",
          actor,
        }),
      );

      const [mAfter, gAfter, aeAfter] = await Promise.all([
        prisma.membership.findUniqueOrThrow({ where: { id: "m1_teacher" } }),
        prisma.contactAccessGrant.findUniqueOrThrow({ where: { id: grant.id } }),
        prisma.authenticationEvent.findUniqueOrThrow({ where: { id: authEvent.id } }),
      ]);
      assert.equal(mAfter.authorizationVersion, 2);
      assert.ok(gAfter.revokedAt !== null);
      assert.equal(gAfter.revokedBy, "m1_principal");
      assert.ok(aeAfter.expiresAt.getTime() <= Date.now() + 1000);

      const stale = evaluateAuthorization({
        actor: {
          userId: "u3",
          isUserActive: true,
          membershipId: "m1_teacher",
          isMembershipActive: true,
          schoolId: "s1",
          role: "TEACHER",
          authorizationVersion: mAfter.authorizationVersion,
          customPermissionsEnabled: false,
          permissions: [],
          school: { routeAccessRestricted: false, allowedRoutes: [] },
        },
        allowedRoles: ["TEACHER"],
        expectedAuthorizationVersion: authEvent.authorizationVersion ?? undefined,
      });
      assert.equal(stale.allowed, false);
      if (!stale.allowed) {
        assert.equal(stale.reason, "DENIED_STALE_AUTHORIZATION");
        assert.equal(stale.status, 401);
      }
    });

    // --- SECTION 5 & 8: Concurrent Serializable Succession, Former Principal Denial & Post-Succession Revocation ---
    await check("Concurrent Serializable Principal succession preserves single active owner, revokes former devices, blocks former Principal grants, and allows new Privacy Authority to revoke pre-succession grants", async () => {
      const s1Staff = await prisma.membership.create({
        data: { schoolId: "s1", userId: "u5", role: "ACCOUNTANT", designation: "Accountant", isActive: true, contactAccessRequestsEnabled: true },
      });
      const preSuccessionReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: s1Staff.id,
          purpose: "Fee follow-up before succession",
          scope: "SCHOOL_WIDE",
          status: "APPROVED",
          resolvedBy: "m1_principal",
          resolvedAt: new Date(),
        },
      });
      const preSuccessionGrant = await prisma.contactAccessGrant.create({
        data: {
          schoolId: "s1",
          membershipId: s1Staff.id,
          requestId: preSuccessionReq.id,
          scope: "SCHOOL_WIDE",
          approvedBy: "m1_principal",
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });

      const m1Successor2 = await prisma.membership.create({
        data: { schoolId: "s1", userId: "u15", role: "SCHOOL_ADMIN", designation: "Dean", isActive: true },
      });

      const transfer = (targetMembershipId: string) =>
        prisma.$transaction(
          async (tx) => {
            const current = await tx.membership.findFirst({
              where: { schoolId: "s1", isPrivacyAuthority: true, isActive: true },
            });
            if (!current) throw new Error("NO_OWNER");
            await tx.membership.update({
              where: { id: current.id },
              data: { isPrivacyAuthority: false, authorizationVersion: { increment: 1 } },
            });
            await tx.membership.update({
              where: { id: targetMembershipId },
              data: { isPrivacyAuthority: true, privacyAuthorityGrantedAt: new Date(), authorizationVersion: { increment: 1 } },
            });
            await tx.schoolVault.update({
              where: { schoolId: "s1" },
              data: { ownerMembershipId: targetMembershipId },
            });
            await revokeStaffAuthorizations(tx, {
              schoolId: "s1",
              targetMembershipId: current.id,
              targetUserId: current.userId,
              reason: "PRINCIPAL_SUCCESSION",
              actor: { membershipId: targetMembershipId, schoolId: "s1", userId: current.userId, role: "SCHOOL_ADMIN", user: {} },
              revokePrivacyAuthority: false,
              revokeVaultDevices: true,
              revokeContactGrants: true,
              expireSensitiveSessions: true,
            });
            return targetMembershipId;
          },
          { isolationLevel: "Serializable" },
        );

      const outcomes = await Promise.allSettled([transfer("m1_vp"), transfer(m1Successor2.id)]);
      assert.ok(outcomes.some((o) => o.status === "fulfilled"), "At least one succession must succeed");

      const [activeOwners, vault, formerDevice] = await Promise.all([
        prisma.membership.findMany({ where: { schoolId: "s1", isPrivacyAuthority: true, isActive: true } }),
        prisma.schoolVault.findUniqueOrThrow({ where: { schoolId: "s1" } }),
        prisma.vaultDevice.findUniqueOrThrow({ where: { id: "vd_s1_1" } }),
      ]);
      assert.equal(activeOwners.length, 1);
      const newAuthority = activeOwners[0];
      assert.equal(vault.ownerMembershipId, newAuthority.id);
      assert.equal(formerDevice.status, "REVOKED");

      const postSuccessionAttemptReq = await prisma.contactAccessRequest.create({
        data: {
          schoolId: "s1",
          membershipId: s1Staff.id,
          purpose: "Former principal unauthorized grant attempt",
          scope: "SCHOOL_WIDE",
          status: "APPROVED",
          resolvedBy: "m1_principal",
          resolvedAt: new Date(),
        },
      });
      await assert.rejects(
        () =>
          prisma.contactAccessGrant.create({
            data: {
              schoolId: "s1",
              membershipId: s1Staff.id,
              requestId: postSuccessionAttemptReq.id,
              scope: "SCHOOL_WIDE",
              approvedBy: "m1_principal",
            },
          }),
        /23514|Contact grant requires a matching approved request and active Privacy Authority/,
      );

      await assert.rejects(
        () =>
          prisma.contactAccessGrant.update({
            where: { id: preSuccessionGrant.id },
            data: { revokedAt: new Date(), revokedBy: "m1_principal" },
          }),
        /23514|Contact grant revocation requires an active Privacy Authority/,
      );

      const revokedBySuccessor = await prisma.contactAccessGrant.update({
        where: { id: preSuccessionGrant.id },
        data: { revokedAt: new Date(), revokedBy: newAuthority.id },
      });
      assert.ok(revokedBySuccessor.revokedAt !== null);
      assert.equal(revokedBySuccessor.revokedBy, newAuthority.id);
    });

    console.log(`ALL ${passed} PHASE 3 CURRENT-SCHEMA REGRESSION ASSERTIONS PASSED`);
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  try {
    if (phaseArg === "seed") {
      await seedPrePhase3Data();
    } else if (phaseArg === "historical-verify") {
      await verifyHistoricalPhase3Sql();
    } else {
      await verifyCurrentSchemaRegression();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("PHASE 3 DB INTEGRATION TEST FAILED:", err);
  process.exitCode = 1;
});
