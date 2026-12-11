CREATE TYPE "ContactChangeOperation" AS ENUM ('ADD','CORRECT','REPLACE','REMOVE');
CREATE TYPE "ContactChangeStatus" AS ENUM ('PENDING','APPROVED','REJECTED','CANCELLED');

CREATE TABLE "ContactChangeRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "field" VARCHAR(32) NOT NULL,
  "operation" "ContactChangeOperation" NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "expectedRecordUpdatedAt" TIMESTAMP(3) NOT NULL,
  "makerMembershipId" TEXT NOT NULL,
  "status" "ContactChangeStatus" NOT NULL DEFAULT 'PENDING',
  "checkerMembershipId" TEXT,
  "decisionReason" VARCHAR(1000),
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactChangeRequest_schoolId_makerMembershipId_fkey" FOREIGN KEY ("schoolId","makerMembershipId") REFERENCES "Membership"("schoolId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ContactChangeRequest_schoolId_studentId_fkey" FOREIGN KEY ("schoolId","studentId") REFERENCES "Student"("schoolId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "contact_change_field" CHECK ("field" IN ('phone','alternatePhone','fatherPhone','motherPhone','guardianPhone')),
  CONSTRAINT "contact_change_reason" CHECK (length(btrim("reason")) >= 10),
  CONSTRAINT "contact_change_resolution" CHECK (
    ("status" = 'PENDING' AND "checkerMembershipId" IS NULL AND "decisionReason" IS NULL AND "decidedAt" IS NULL) OR
    ("status" <> 'PENDING' AND "checkerMembershipId" IS NOT NULL AND "checkerMembershipId" <> "makerMembershipId" AND "decisionReason" IS NOT NULL AND length(btrim("decisionReason")) >= 10 AND "decidedAt" IS NOT NULL)
  )
);
CREATE INDEX "ContactChangeRequest_schoolId_status_createdAt_idx" ON "ContactChangeRequest"("schoolId","status","createdAt");
CREATE INDEX "ContactChangeRequest_schoolId_makerMembershipId_createdAt_idx" ON "ContactChangeRequest"("schoolId","makerMembershipId","createdAt" DESC);

CREATE TABLE "ContactChangeEnvelope" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "wrappedKey" TEXT NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "nonce" VARCHAR(32) NOT NULL,
  "bindingDigest" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactChangeEnvelope_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ContactChangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactChangeEnvelope_schoolId_deviceId_fkey" FOREIGN KEY ("schoolId","deviceId") REFERENCES "VaultDevice"("schoolId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "contact_change_envelope_binding" CHECK ("bindingDigest" ~ '^[0-9a-f]{64}$')
);
CREATE UNIQUE INDEX "ContactChangeEnvelope_schoolId_requestId_deviceId_key" ON "ContactChangeEnvelope"("schoolId","requestId","deviceId");
CREATE INDEX "ContactChangeEnvelope_schoolId_deviceId_createdAt_idx" ON "ContactChangeEnvelope"("schoolId","deviceId","createdAt");

CREATE FUNCTION schooldb_contact_change_envelope_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Contact change envelopes are immutable' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER contact_change_envelope_no_update BEFORE UPDATE ON "ContactChangeEnvelope"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_change_envelope_immutable();
