-- Additive contact-approval foundation; no existing contact records are changed.
CREATE TYPE "ContactAccessScope" AS ENUM ('ASSIGNED_CLASSES','SELECTED','SCHOOL_WIDE');
CREATE TYPE "ContactRequestStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TYPE "ContactViewReason" AS ENUM ('ATTENDANCE','EMERGENCY','PARENT_MEETING','OTHER');
CREATE TYPE "ContactAccessAction" AS ENUM ('REQUESTED','APPROVED','REJECTED','REVOKED','REVEALED','DENIED');

CREATE UNIQUE INDEX "Membership_schoolId_id_key" ON "Membership"("schoolId","id");
CREATE TABLE "ContactAccessRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "purpose" VARCHAR(500) NOT NULL,
  "scope" "ContactAccessScope" NOT NULL,
  "classIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "sectionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "status" "ContactRequestStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "resolvedBy" TEXT,
  CONSTRAINT "ContactAccessRequest_schoolId_membershipId_fkey" FOREIGN KEY ("schoolId","membershipId") REFERENCES "Membership"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_request_scope_shape" CHECK (("scope" = 'SELECTED' AND cardinality("classIds") + cardinality("sectionIds") > 0) OR ("scope" <> 'SELECTED' AND cardinality("classIds") = 0 AND cardinality("sectionIds") = 0)),
  CONSTRAINT "contact_request_resolution" CHECK (("status" = 'PENDING' AND "resolvedAt" IS NULL AND "resolvedBy" IS NULL) OR ("status" <> 'PENDING' AND "resolvedAt" IS NOT NULL AND "resolvedBy" IS NOT NULL AND "resolvedBy" <> "membershipId"))
);
CREATE UNIQUE INDEX "ContactAccessRequest_schoolId_membershipId_id_key" ON "ContactAccessRequest"("schoolId","membershipId","id");
CREATE INDEX "ContactAccessRequest_schoolId_status_createdAt_idx" ON "ContactAccessRequest"("schoolId","status","createdAt");
CREATE INDEX "ContactAccessRequest_schoolId_membershipId_createdAt_idx" ON "ContactAccessRequest"("schoolId","membershipId","createdAt");
CREATE TABLE "ContactAccessGrant" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "scope" "ContactAccessScope" NOT NULL,
  "classIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "sectionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "approvedBy" TEXT NOT NULL,
  "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "revokedBy" TEXT,
  CONSTRAINT "ContactAccessGrant_schoolId_membershipId_fkey" FOREIGN KEY ("schoolId","membershipId") REFERENCES "Membership"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactAccessGrant_schoolId_membershipId_requestId_fkey" FOREIGN KEY ("schoolId","membershipId","requestId") REFERENCES "ContactAccessRequest"("schoolId","membershipId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_grant_scope_shape" CHECK (("scope" = 'SELECTED' AND cardinality("classIds") + cardinality("sectionIds") > 0) OR ("scope" <> 'SELECTED' AND cardinality("classIds") = 0 AND cardinality("sectionIds") = 0)),
  CONSTRAINT "contact_grant_expiry" CHECK ("expiresAt" > "approvedAt" AND "approvedBy" <> "membershipId"),
  CONSTRAINT "contact_grant_revocation" CHECK (("revokedAt" IS NULL AND "revokedBy" IS NULL) OR ("revokedAt" IS NOT NULL AND "revokedBy" IS NOT NULL))
);
CREATE UNIQUE INDEX "ContactAccessGrant_schoolId_membershipId_requestId_key" ON "ContactAccessGrant"("schoolId","membershipId","requestId");
CREATE INDEX "ContactAccessGrant_schoolId_membershipId_expiresAt_idx" ON "ContactAccessGrant"("schoolId","membershipId","expiresAt");
CREATE INDEX "ContactAccessGrant_schoolId_expiresAt_idx" ON "ContactAccessGrant"("schoolId","expiresAt");
CREATE TABLE "ContactAccessEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "actorMembershipId" TEXT NOT NULL,
  "actorRole" "Role" NOT NULL,
  "targetMembershipId" TEXT,
  "studentId" TEXT,
  "classId" TEXT,
  "sectionId" TEXT,
  "requestId" TEXT,
  "grantId" TEXT,
  "field" VARCHAR(32),
  "reason" "ContactViewReason",
  "action" "ContactAccessAction" NOT NULL,
  "decisionCode" VARCHAR(40) NOT NULL,
  "sessionFingerprint" VARCHAR(64),
  "deviceFingerprint" VARCHAR(64),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_event_field" CHECK ("field" IS NULL OR "field" IN ('phone','alternatePhone','fatherPhone','motherPhone','guardianPhone')),
  CONSTRAINT "contact_event_session_hash" CHECK ("sessionFingerprint" IS NULL OR "sessionFingerprint" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "contact_event_device_hash" CHECK ("deviceFingerprint" IS NULL OR "deviceFingerprint" ~ '^[0-9a-f]{64}$')
);
CREATE INDEX "ContactAccessEvent_schoolId_createdAt_idx" ON "ContactAccessEvent"("schoolId","createdAt");
CREATE INDEX "ContactAccessEvent_schoolId_actorMembershipId_createdAt_idx" ON "ContactAccessEvent"("schoolId","actorMembershipId","createdAt");

-- Audit snapshots intentionally have no cascading foreign keys. A membership
-- deletion must not erase historical events. Database administrators can still
-- alter DDL; this is append-only enforcement, not tamper-proof external storage.
CREATE FUNCTION schooldb_contact_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Contact access events are append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER contact_event_no_mutation BEFORE UPDATE OR DELETE ON "ContactAccessEvent"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_event_append_only();
CREATE TRIGGER contact_event_no_truncate BEFORE TRUNCATE ON "ContactAccessEvent"
FOR EACH STATEMENT EXECUTE FUNCTION schooldb_contact_event_append_only();
