ALTER TYPE "ContactAccessAction" ADD VALUE IF NOT EXISTS 'DELIVERY_REQUESTED';
ALTER TYPE "ContactAccessAction" ADD VALUE IF NOT EXISTS 'DELIVERED';
ALTER TYPE "ContactAccessAction" ADD VALUE IF NOT EXISTS 'CONSUMED';

CREATE UNIQUE INDEX "ContactAccessGrant_schoolId_id_key" ON "ContactAccessGrant"("schoolId", "id");

CREATE TABLE "ContactRevealRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "grantId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "field" VARCHAR(32) NOT NULL,
  "reason" "ContactViewReason" NOT NULL,
  "recipientSessionFingerprint" VARCHAR(64) NOT NULL,
  "recipientKeyFingerprint" VARCHAR(64) NOT NULL,
  "recipientPublicKeyJwk" JSONB NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "deliveredAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  CONSTRAINT "ContactRevealRequest_schoolId_membershipId_fkey" FOREIGN KEY ("schoolId","membershipId") REFERENCES "Membership"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactRevealRequest_schoolId_grantId_fkey" FOREIGN KEY ("schoolId","grantId") REFERENCES "ContactAccessGrant"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactRevealRequest_schoolId_studentId_fkey" FOREIGN KEY ("schoolId","studentId") REFERENCES "Student"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_reveal_request_field" CHECK ("field" IN ('phone','alternatePhone','fatherPhone','motherPhone','guardianPhone')),
  CONSTRAINT "contact_reveal_request_fingerprints" CHECK ("recipientSessionFingerprint" ~ '^[0-9a-f]{64}$' AND "recipientKeyFingerprint" ~ '^[A-Za-z0-9_-]{43}$'),
  CONSTRAINT "contact_reveal_request_status" CHECK ("status" IN ('PENDING','DELIVERED','CONSUMED','EXPIRED')),
  CONSTRAINT "contact_reveal_request_expiry" CHECK ("expiresAt" > "createdAt" AND "expiresAt" <= "createdAt" + INTERVAL '2 minutes')
);
CREATE INDEX "ContactRevealRequest_schoolId_status_expiresAt_idx" ON "ContactRevealRequest"("schoolId","status","expiresAt");
CREATE INDEX "ContactRevealRequest_schoolId_membershipId_createdAt_idx" ON "ContactRevealRequest"("schoolId","membershipId","createdAt" DESC);

CREATE TABLE "ContactEncryptedDelivery" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL UNIQUE,
  "keyVersion" INTEGER NOT NULL,
  "wrappedKey" TEXT NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "nonce" VARCHAR(32) NOT NULL,
  "bindingDigest" VARCHAR(64) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "deliveredBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactEncryptedDelivery_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ContactRevealRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_delivery_binding" CHECK ("bindingDigest" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "contact_delivery_expiry" CHECK ("expiresAt" > "createdAt" AND "expiresAt" <= "createdAt" + INTERVAL '30 seconds')
);
CREATE INDEX "ContactEncryptedDelivery_schoolId_expiresAt_idx" ON "ContactEncryptedDelivery"("schoolId","expiresAt");

CREATE FUNCTION schooldb_contact_delivery_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Encrypted contact deliveries are immutable' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER contact_delivery_no_mutation BEFORE UPDATE ON "ContactEncryptedDelivery"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_delivery_immutable();
