-- NULL represents a Principal-approved grant with no scheduled expiration.
-- Existing timestamps are retained; the earlier migration remains unchanged.
BEGIN;
ALTER TABLE "ContactAccessGrant" ALTER COLUMN "expiresAt" DROP NOT NULL;
ALTER TABLE "ContactAccessGrant" DROP CONSTRAINT "contact_grant_expiry";
ALTER TABLE "ContactAccessGrant" ADD CONSTRAINT "contact_grant_expiry"
  CHECK (("expiresAt" IS NULL OR "expiresAt" > "approvedAt") AND "approvedBy" <> "membershipId");
COMMIT;
