-- Phase 3: Independent Privacy Authority, Authorization Versioning & Contact Vault Ownership
-- Additive, backward-compatible migration. Preserves existing AES-256-GCM cryptography and data.

ALTER TABLE "Membership"
  ADD COLUMN IF NOT EXISTS "isPrivacyAuthority" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "privacyAuthorityGrantedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "privacyAuthorityGrantedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "authorizationVersion" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "SchoolVault"
  ADD COLUMN IF NOT EXISTS "ownerMembershipId" TEXT;

ALTER TABLE "AuthenticationEvent"
  ADD COLUMN IF NOT EXISTS "authorizationVersion" INTEGER;

-- Enforce at most one active Privacy Authority per school at the database layer.
CREATE UNIQUE INDEX IF NOT EXISTS "Membership_schoolId_active_privacy_authority_key"
  ON "Membership" ("schoolId")
  WHERE "isPrivacyAuthority" = true AND "isActive" = true;

CREATE INDEX IF NOT EXISTS "Membership_schoolId_isPrivacyAuthority_isActive_idx"
  ON "Membership" ("schoolId", "isPrivacyAuthority", "isActive");

CREATE INDEX IF NOT EXISTS "SchoolVault_schoolId_ownerMembershipId_idx"
  ON "SchoolVault" ("schoolId", "ownerMembershipId");

-- Enforce that only SCHOOL_ADMIN memberships can ever hold Privacy Authority.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Membership_privacy_authority_requires_school_admin_chk'
  ) THEN
    ALTER TABLE "Membership"
      ADD CONSTRAINT "Membership_privacy_authority_requires_school_admin_chk"
      CHECK (NOT "isPrivacyAuthority" OR "role" = 'SCHOOL_ADMIN');
  END IF;
END $$;

-- Composite foreign key guarantees Vault owner belongs to the exact same schoolId
-- and blocks deleting an active Vault owner without formal succession/reconciliation.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SchoolVault_schoolId_ownerMembershipId_fkey'
  ) THEN
    ALTER TABLE "SchoolVault"
      ADD CONSTRAINT "SchoolVault_schoolId_ownerMembershipId_fkey"
      FOREIGN KEY ("schoolId", "ownerMembershipId")
      REFERENCES "Membership" ("schoolId", "id")
      ON DELETE RESTRICT
      ON UPDATE CASCADE;
  END IF;
END $$;

-- Deterministic, safe backfill:
-- 1. Identify schools whose approved, non-revoked VaultDevice rows ALL belong to a single
--    userId who holds an active SCHOOL_ADMIN membership in that school, AND where NO OTHER
--    active SCHOOL_ADMIN holds the normalized 'PRINCIPAL' designation (preventing silent
--    auto-assignment when device ownership and designation evidence conflict).
WITH approved_device_users AS (
  SELECT
    d."schoolId",
    MIN(d."userId") AS sole_user_id,
    COUNT(DISTINCT d."userId") AS distinct_user_count
  FROM "VaultDevice" d
  WHERE d."status" = 'APPROVED'
    AND d."revokedAt" IS NULL
  GROUP BY d."schoolId"
),
vault_device_owners AS (
  SELECT
    m."schoolId",
    m."id" AS membership_id
  FROM approved_device_users adu
  INNER JOIN "Membership" m
    ON m."schoolId" = adu."schoolId"
   AND m."userId" = adu.sole_user_id
   AND m."isActive" = true
   AND m."role" = 'SCHOOL_ADMIN'
  WHERE adu.distinct_user_count = 1
    AND NOT EXISTS (
      SELECT 1
      FROM "Membership" conflict
      WHERE conflict."schoolId" = m."schoolId"
        AND conflict."id" <> m."id"
        AND conflict."isActive" = true
        AND conflict."role" = 'SCHOOL_ADMIN'
        AND UPPER(TRIM(BOTH '_' FROM REGEXP_REPLACE(COALESCE(conflict."designation", ''), '[^a-zA-Z0-9]+', '_', 'g'))) = 'PRINCIPAL'
    )
),
-- 2. Otherwise, for schools with ZERO approved non-revoked VaultDevice rows, backfill
--    ONLY when EXACTLY ONE active SCHOOL_ADMIN has normalized designation 'PRINCIPAL'.
--    Ambiguous schools (>1 Principal, 0 Principals, conflicting device owners, or
--    conflicting device vs designation) are intentionally left unbackfilled for
--    authorized reconciliation.
unique_principal_members AS (
  SELECT
    m."schoolId",
    MIN(m."id") AS membership_id
  FROM "Membership" m
  WHERE m."isActive" = true
    AND m."role" = 'SCHOOL_ADMIN'
    AND UPPER(TRIM(BOTH '_' FROM REGEXP_REPLACE(COALESCE(m."designation", ''), '[^a-zA-Z0-9]+', '_', 'g'))) = 'PRINCIPAL'
    AND NOT EXISTS (
      SELECT 1 FROM approved_device_users adu WHERE adu."schoolId" = m."schoolId"
    )
  GROUP BY m."schoolId"
  HAVING COUNT(*) = 1
),
resolved_authorities AS (
  SELECT "schoolId", membership_id FROM vault_device_owners
  UNION ALL
  SELECT "schoolId", membership_id FROM unique_principal_members
)
UPDATE "Membership" m
SET
  "isPrivacyAuthority" = true,
  "privacyAuthorityGrantedAt" = COALESCE(m."privacyAuthorityGrantedAt", NOW()),
  "privacyAuthorityGrantedBy" = COALESCE(m."privacyAuthorityGrantedBy", 'SYSTEM_BACKFILL_PHASE3')
FROM resolved_authorities r
WHERE m."id" = r.membership_id
  AND m."schoolId" = r."schoolId"
  AND m."isPrivacyAuthority" = false
  AND NOT EXISTS (
    SELECT 1
    FROM "Membership" existing
    WHERE existing."schoolId" = m."schoolId"
      AND existing."isActive" = true
      AND existing."isPrivacyAuthority" = true
  );

-- Backfill SchoolVault.ownerMembershipId strictly from the uniquely resolved active Privacy Authority.
UPDATE "SchoolVault" sv
SET "ownerMembershipId" = m."id"
FROM "Membership" m
WHERE sv."schoolId" = m."schoolId"
  AND m."isActive" = true
  AND m."isPrivacyAuthority" = true
  AND m."role" = 'SCHOOL_ADMIN'
  AND sv."ownerMembershipId" IS NULL;

-- Replace legacy designation-based PostgreSQL trigger functions (originally created in
-- 20261209100000_contact_access_approval_guards) so active database security policies
-- enforce explicit Membership.isPrivacyAuthority and SchoolVault.ownerMembershipId
-- rather than mutable designation strings.
CREATE OR REPLACE FUNCTION schooldb_contact_grant_approval_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "ContactAccessRequest" r
    JOIN "Membership" approver ON approver."schoolId" = r."schoolId" AND approver.id = r."resolvedBy"
    JOIN "Membership" requester ON requester."schoolId" = r."schoolId" AND requester.id = r."membershipId"
    WHERE r.id = NEW."requestId" AND r."schoolId" = NEW."schoolId"
      AND r."membershipId" = NEW."membershipId" AND r.status = 'APPROVED'
      AND r."resolvedBy" = NEW."approvedBy"
      AND requester."isActive" AND approver."isActive"
      AND approver.role::text = 'SCHOOL_ADMIN'
      AND approver."isPrivacyAuthority" = true
      AND (
        NOT EXISTS (
          SELECT 1 FROM "SchoolVault" sv
          WHERE sv."schoolId" = r."schoolId" AND sv.status = 'ACTIVE'
        )
        OR EXISTS (
          SELECT 1 FROM "SchoolVault" sv
          WHERE sv."schoolId" = r."schoolId"
            AND sv.status = 'ACTIVE'
            AND sv."ownerMembershipId" = approver.id
        )
      )
      AND ((requester.role::text = 'TEACHER' AND NEW.scope = 'ASSIGNED_CLASSES')
        OR (requester.role::text IN ('ACCOUNTANT','RECEPTIONIST','SCHOOL_ADMIN')
          AND NOT (requester.role::text = 'SCHOOL_ADMIN' AND requester."isPrivacyAuthority" = true)
          AND NEW.scope IN ('SELECTED','SCHOOL_WIDE')))
      AND NEW."revokedAt" IS NULL AND NEW."revokedBy" IS NULL
  ) THEN
    RAISE EXCEPTION 'Contact grant requires a matching approved request and active Privacy Authority' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- Expiry (including NULL = never expires), identity and scope remain immutable.
-- Renewal requires a new approval; revocation cannot be undone.
-- Revocation is authorized for the school's current active Privacy Authority (including
-- after authority transfer from a former Principal) or an active SCHOOL_ADMIN completing
-- an administrative deactivation/access-disable cascade on an inactive/disabled target.
CREATE OR REPLACE FUNCTION schooldb_contact_grant_update_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW."schoolId", NEW."membershipId", NEW."requestId", NEW."approvedBy", NEW."approvedAt", NEW.scope, NEW."classIds", NEW."sectionIds", NEW."expiresAt")
    IS DISTINCT FROM
    (OLD.id, OLD."schoolId", OLD."membershipId", OLD."requestId", OLD."approvedBy", OLD."approvedAt", OLD.scope, OLD."classIds", OLD."sectionIds", OLD."expiresAt")
    OR (OLD."revokedAt" IS NOT NULL AND (NEW."revokedAt", NEW."revokedBy") IS DISTINCT FROM (OLD."revokedAt", OLD."revokedBy")) THEN
    RAISE EXCEPTION 'Contact grant renewal requires a new approval' USING ERRCODE = '23514';
  END IF;
  IF OLD."revokedAt" IS NULL AND NEW."revokedAt" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Membership" m
    WHERE m."schoolId" = NEW."schoolId"
      AND m.id = NEW."revokedBy"
      AND m."isActive"
      AND m.role::text = 'SCHOOL_ADMIN'
      AND (
        m."isPrivacyAuthority" = true
        OR EXISTS (
          SELECT 1 FROM "Membership" target
          WHERE target."schoolId" = NEW."schoolId"
            AND target.id = NEW."membershipId"
            AND (NOT target."isActive" OR NOT target."contactAccessRequestsEnabled")
        )
      )
  ) THEN
    RAISE EXCEPTION 'Contact grant revocation requires an active Privacy Authority' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
