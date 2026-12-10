-- Additional defense in depth for the staff request switch.
-- No existing rows are changed. Keep the tenant foreign key responsible for
-- missing or cross-school memberships, and lock the matching membership
-- against concurrent disable/enable operations until the transaction ends.
CREATE FUNCTION schooldb_contact_request_enabled_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  eligible boolean;
BEGIN
  SELECT m."isActive" AND m."contactAccessRequestsEnabled" INTO eligible
  FROM "Membership" m
  WHERE m."schoolId" = NEW."schoolId" AND m.id = NEW."membershipId"
  FOR SHARE;
  IF FOUND AND NOT eligible THEN
    RAISE EXCEPTION 'Contact access requests are disabled for this membership' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_request_enabled_guard BEFORE INSERT ON "ContactAccessRequest"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_request_enabled_guard();

-- Serialize grant insertion against concurrent membership access changes.
CREATE OR REPLACE FUNCTION schooldb_contact_grant_enabled_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  eligible boolean;
BEGIN
  SELECT m."isActive" AND m."contactAccessRequestsEnabled" INTO eligible
  FROM "Membership" m
  WHERE m."schoolId" = NEW."schoolId" AND m.id = NEW."membershipId"
  FOR SHARE;
  IF NOT FOUND OR NOT eligible THEN
    RAISE EXCEPTION 'Contact access is disabled for this membership' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
