-- Additive staff-level switch. Existing grants and contact values are not rewritten.
ALTER TABLE "Membership" ADD COLUMN "contactAccessRequestsEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TYPE "ContactAccessAction" ADD VALUE 'STAFF_DISABLED';
ALTER TYPE "ContactAccessAction" ADD VALUE 'STAFF_ENABLED';

CREATE FUNCTION schooldb_contact_grant_enabled_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Membership" m WHERE m."schoolId" = NEW."schoolId"
      AND m.id = NEW."membershipId" AND m."isActive" AND m."contactAccessRequestsEnabled"
  ) THEN
    RAISE EXCEPTION 'Contact access is disabled for this membership' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_grant_enabled_guard BEFORE INSERT ON "ContactAccessGrant"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_grant_enabled_guard();
