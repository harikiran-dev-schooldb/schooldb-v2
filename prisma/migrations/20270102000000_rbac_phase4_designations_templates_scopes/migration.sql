-- Phase 4 RBAC: Custom School Designations, Permission Templates, Granular Action Permissions and Data Scopes
-- Additive, tenant-isolated, backward-compatible migration. Does NOT modify existing Role enum, encryption, or Privacy Authority.

-- 1. Create PermissionTemplate table
CREATE TABLE "PermissionTemplate" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "normalizedName" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "baseRole" "Role" NOT NULL,
    "isSystemDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "modulePermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "actionPermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "defaultScope" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PermissionTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PermissionTemplate_schoolId_id_key" ON "PermissionTemplate"("schoolId", "id");
CREATE UNIQUE INDEX "PermissionTemplate_schoolId_normalizedName_key" ON "PermissionTemplate"("schoolId", "normalizedName");
CREATE INDEX "PermissionTemplate_schoolId_isActive_baseRole_idx" ON "PermissionTemplate"("schoolId", "isActive", "baseRole");

ALTER TABLE "PermissionTemplate"
    ADD CONSTRAINT "PermissionTemplate_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Create SchoolDesignation table
CREATE TABLE "SchoolDesignation" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "normalizedName" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "baseRole" "Role" NOT NULL,
    "isSystemDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "permissionTemplateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolDesignation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SchoolDesignation_schoolId_id_key" ON "SchoolDesignation"("schoolId", "id");
CREATE UNIQUE INDEX "SchoolDesignation_schoolId_normalizedName_key" ON "SchoolDesignation"("schoolId", "normalizedName");
CREATE INDEX "SchoolDesignation_schoolId_isActive_baseRole_idx" ON "SchoolDesignation"("schoolId", "isActive", "baseRole");
CREATE INDEX "SchoolDesignation_schoolId_permissionTemplateId_idx" ON "SchoolDesignation"("schoolId", "permissionTemplateId");

ALTER TABLE "SchoolDesignation"
    ADD CONSTRAINT "SchoolDesignation_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SchoolDesignation"
    ADD CONSTRAINT "SchoolDesignation_schoolId_permissionTemplateId_fkey"
    FOREIGN KEY ("schoolId", "permissionTemplateId") REFERENCES "PermissionTemplate"("schoolId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Add additive Phase 4 columns to Membership
ALTER TABLE "Membership"
    ADD COLUMN "designationId" TEXT,
    ADD COLUMN "permissionTemplateId" TEXT,
    ADD COLUMN "actionPermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "dataScope" JSONB;

CREATE INDEX "Membership_schoolId_designationId_idx" ON "Membership"("schoolId", "designationId");
CREATE INDEX "Membership_schoolId_permissionTemplateId_idx" ON "Membership"("schoolId", "permissionTemplateId");

ALTER TABLE "Membership"
    ADD CONSTRAINT "Membership_schoolId_designationId_fkey"
    FOREIGN KEY ("schoolId", "designationId") REFERENCES "SchoolDesignation"("schoolId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Membership"
    ADD CONSTRAINT "Membership_schoolId_permissionTemplateId_fkey"
    FOREIGN KEY ("schoolId", "permissionTemplateId") REFERENCES "PermissionTemplate"("schoolId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Deterministic, non-expanding backfill of existing Membership.designation strings
-- Creates school-scoped SchoolDesignation rows for existing non-empty designation strings
-- and links Membership.designationId without modifying customPermissionsEnabled, permissions,
-- actionPermissions, permissionTemplateId, isPrivacyAuthority, or authorizationVersion.
WITH distinct_designations AS (
    SELECT DISTINCT ON ("schoolId", LOWER(BTRIM("designation")))
        "schoolId",
        LEFT(BTRIM("designation"), 80) AS "name",
        LEFT(LOWER(BTRIM("designation")), 80) AS "normalizedName",
        "role" AS "baseRole"
    FROM "Membership"
    WHERE "designation" IS NOT NULL
      AND BTRIM("designation") <> ''
    ORDER BY "schoolId", LOWER(BTRIM("designation")), "createdAt" ASC, "id" ASC
)
INSERT INTO "SchoolDesignation" (
    "id",
    "schoolId",
    "name",
    "normalizedName",
    "description",
    "baseRole",
    "isSystemDefault",
    "isActive",
    "permissionTemplateId",
    "createdAt",
    "updatedAt"
)
SELECT
    'desig_' || md5("schoolId" || ':' || "normalizedName"),
    "schoolId",
    "name",
    "normalizedName",
    'Migrated from existing staff designation',
    "baseRole",
    false,
    true,
    NULL,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM distinct_designations
ON CONFLICT ("schoolId", "normalizedName") DO NOTHING;

UPDATE "Membership" m
SET "designationId" = d."id"
FROM "SchoolDesignation" d
WHERE m."schoolId" = d."schoolId"
  AND m."designationId" IS NULL
  AND m."designation" IS NOT NULL
  AND BTRIM(m."designation") <> ''
  AND LEFT(LOWER(BTRIM(m."designation")), 80) = d."normalizedName";
