-- Additive, no existing data rewritten or removed.
CREATE UNIQUE INDEX "Membership_schoolId_id_key" ON "Membership"("schoolId", "id");

CREATE TABLE "ContactAccessRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "requesterRole" TEXT NOT NULL CHECK ("requesterRole" IN ('TEACHER','ACCOUNTANT','RECEPTIONIST','SCHOOL_ADMIN')),
  "purpose" TEXT NOT NULL CHECK (length(btrim("purpose")) BETWEEN 1 AND 500),
  "requestedScope" JSONB NOT NULL CHECK (jsonb_typeof("requestedScope") = 'object' AND ("requestedScope"->>'kind' IN ('TEACHER_ASSIGNMENTS','SELECTED','SCHOOL_WIDE')) IS TRUE),
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','APPROVED','REJECTED')),
  "resolvedBy" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactAccessRequest_actor_fkey" FOREIGN KEY ("schoolId","membershipId") REFERENCES "Membership"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactAccessRequest_resolution_check" CHECK (
    ("status" = 'PENDING' AND "resolvedBy" IS NULL AND "resolvedAt" IS NULL)
    OR ("status" IN ('APPROVED','REJECTED') AND "resolvedBy" IS NOT NULL AND "resolvedBy" <> "membershipId" AND "resolvedAt" IS NOT NULL)
  )
);
CREATE UNIQUE INDEX "ContactAccessRequest_tenant_actor_id_key" ON "ContactAccessRequest"("schoolId","membershipId","id");
CREATE INDEX "ContactAccessRequest_inbox_idx" ON "ContactAccessRequest"("schoolId","status","createdAt");
CREATE INDEX "ContactAccessRequest_actor_idx" ON "ContactAccessRequest"("schoolId","membershipId","createdAt");
-- Application must resolve the old request before accepting another.
CREATE UNIQUE INDEX "ContactAccessRequest_one_pending_idx" ON "ContactAccessRequest"("schoolId","membershipId") WHERE "status"='PENDING';

CREATE TABLE "ContactAccessGrant" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "approvedRole" TEXT NOT NULL CHECK ("approvedRole" IN ('TEACHER','ACCOUNTANT','RECEPTIONIST','SCHOOL_ADMIN')),
  "approvedBy" TEXT NOT NULL CHECK ("approvedBy" <> "membershipId"),
  "scope" JSONB NOT NULL CHECK (jsonb_typeof("scope") = 'object' AND ("scope"->>'kind' IN ('TEACHER_ASSIGNMENTS','SELECTED','SCHOOL_WIDE')) IS TRUE),
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "revokedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactAccessGrant_request_fkey" FOREIGN KEY ("schoolId","membershipId","requestId") REFERENCES "ContactAccessRequest"("schoolId","membershipId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactAccessGrant_scope_check" CHECK (("approvedRole"='TEACHER' AND "scope"->>'kind'='TEACHER_ASSIGNMENTS') OR ("approvedRole"<>'TEACHER' AND "scope"->>'kind' IN ('SELECTED','SCHOOL_WIDE'))),
  CONSTRAINT "ContactAccessGrant_expiry_check" CHECK ("expiresAt" > "createdAt"),
  CONSTRAINT "ContactAccessGrant_revoked_check" CHECK (("revokedAt" IS NULL AND "revokedBy" IS NULL) OR ("revokedAt" IS NOT NULL AND "revokedBy" IS NOT NULL AND NOT "enabled"))
);
CREATE UNIQUE INDEX "ContactAccessGrant_request_key" ON "ContactAccessGrant"("schoolId","membershipId","requestId");
CREATE INDEX "ContactAccessGrant_lookup_idx" ON "ContactAccessGrant"("schoolId","membershipId","enabled","expiresAt");
-- Renewal must disable the previous grant in the same transaction.
CREATE UNIQUE INDEX "ContactAccessGrant_one_enabled_idx" ON "ContactAccessGrant"("schoolId","membershipId") WHERE "enabled";

CREATE TABLE "ContactAccessEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "actorMembershipId" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL CHECK ("actorRole" IN ('SUPER_ADMIN','SCHOOL_ADMIN','TEACHER','ACCOUNTANT','RECEPTIONIST','PARENT','STUDENT')),
  "studentId" TEXT,
  "contactField" TEXT CHECK ("contactField" IN ('phone','alternatePhone','fatherPhone','motherPhone','guardianPhone','linkedParentPhone')),
  "classId" TEXT,
  "sectionId" TEXT,
  "reason" TEXT CHECK ("reason" IN ('ATTENDANCE','EMERGENCY','PARENT_MEETING','OTHER')),
  "action" TEXT NOT NULL CHECK ("action" IN ('REQUEST','APPROVE','REJECT','REVOKE','REVEAL','ALERT')),
  "outcome" TEXT NOT NULL CHECK ("outcome" IN ('ALLOW','INACTIVE','TENANT','VAULT_ONLY','INVALID_FIELD','INVALID_REASON','NO_GRANT','EXPIRED','REVOKED','OUT_OF_SCOPE','TEACHER_DISABLED','RATE_LIMIT','DENIED')),
  "grantId" TEXT,
  "requestId" TEXT,
  "sessionFingerprint" TEXT CHECK ("sessionFingerprint" ~ '^[a-f0-9]{64}$'),
  "deviceFingerprint" TEXT CHECK ("deviceFingerprint" ~ '^[a-f0-9]{64}$'),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ContactAccessEvent_timeline_idx" ON "ContactAccessEvent"("schoolId","createdAt");
CREATE INDEX "ContactAccessEvent_actor_idx" ON "ContactAccessEvent"("schoolId","actorMembershipId","createdAt");

CREATE FUNCTION schooldb_contact_event_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Contact access events are append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER contact_event_no_mutation BEFORE UPDATE OR DELETE ON "ContactAccessEvent"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_event_append_only();
CREATE TRIGGER contact_event_no_truncate BEFORE TRUNCATE ON "ContactAccessEvent"
FOR EACH STATEMENT EXECUTE FUNCTION schooldb_contact_event_append_only();

-- Bind a grant to the exact approved request and the current Principal at issuance.
-- Existing grants remain subject to fresh membership and role checks on reveal.
CREATE FUNCTION schooldb_contact_grant_approval_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "ContactAccessRequest" r
    JOIN "Membership" approver ON approver."schoolId" = r."schoolId" AND approver.id = r."resolvedBy"
    JOIN "Membership" requester ON requester."schoolId" = r."schoolId" AND requester.id = r."membershipId"
    WHERE r.id = NEW."requestId" AND r."schoolId" = NEW."schoolId"
      AND r."membershipId" = NEW."membershipId" AND r.status = 'APPROVED'
      AND r."resolvedBy" = NEW."approvedBy" AND r."requesterRole" = NEW."approvedRole"
      AND requester."isActive" AND requester.role::text = NEW."approvedRole"
      AND approver."isActive" AND approver.role::text = 'SCHOOL_ADMIN'
      AND upper(btrim(approver.designation)) = 'PRINCIPAL'
  ) THEN
    RAISE EXCEPTION 'Contact grant requires a matching approved request and active Principal' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_grant_approval_guard BEFORE INSERT ON "ContactAccessGrant"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_grant_approval_guard();

-- Grant identity, scope and expiry cannot be edited in place. Renewal creates
-- a new approved request and grant. Revocation is one-way.
CREATE FUNCTION schooldb_contact_grant_update_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW."schoolId", NEW."membershipId", NEW."requestId", NEW."approvedRole", NEW."approvedBy", NEW.scope, NEW."expiresAt", NEW."createdAt")
     IS DISTINCT FROM
     (OLD.id, OLD."schoolId", OLD."membershipId", OLD."requestId", OLD."approvedRole", OLD."approvedBy", OLD.scope, OLD."expiresAt", OLD."createdAt")
     OR (NOT OLD.enabled AND NEW.enabled)
     OR (OLD."revokedAt" IS NOT NULL AND (NEW."revokedAt", NEW."revokedBy") IS DISTINCT FROM (OLD."revokedAt", OLD."revokedBy")) THEN
    RAISE EXCEPTION 'Contact grant renewal requires a new approval' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_grant_update_guard BEFORE UPDATE ON "ContactAccessGrant"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_grant_update_guard();
