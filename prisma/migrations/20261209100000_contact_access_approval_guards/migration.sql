-- Reconcile PR #67 with the enum/array contact tables already on main.
-- No duplicate tables, no historical migration edits, no production record rewrite.
BEGIN;
CREATE FUNCTION schooldb_contact_grant_approval_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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
      AND upper(btrim(approver.designation)) = 'PRINCIPAL'
      AND ((requester.role::text = 'TEACHER' AND NEW.scope = 'ASSIGNED_CLASSES')
        OR (requester.role::text IN ('ACCOUNTANT','RECEPTIONIST','SCHOOL_ADMIN')
          AND NOT (requester.role::text = 'SCHOOL_ADMIN' AND upper(btrim(coalesce(requester.designation,''))) = 'PRINCIPAL')
          AND NEW.scope IN ('SELECTED','SCHOOL_WIDE')))
      AND NEW."revokedAt" IS NULL AND NEW."revokedBy" IS NULL
  ) THEN
    RAISE EXCEPTION 'Contact grant requires a matching approved request and active Principal' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_grant_approval_guard BEFORE INSERT ON "ContactAccessGrant"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_grant_approval_guard();

-- Expiry (including NULL = never expires), identity and scope are immutable.
-- Renewal creates a new approval; revocation cannot be undone.
CREATE FUNCTION schooldb_contact_grant_update_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW."schoolId", NEW."membershipId", NEW."requestId", NEW."approvedBy", NEW."approvedAt", NEW.scope, NEW."classIds", NEW."sectionIds", NEW."expiresAt")
    IS DISTINCT FROM
    (OLD.id, OLD."schoolId", OLD."membershipId", OLD."requestId", OLD."approvedBy", OLD."approvedAt", OLD.scope, OLD."classIds", OLD."sectionIds", OLD."expiresAt")
    OR (OLD."revokedAt" IS NOT NULL AND (NEW."revokedAt", NEW."revokedBy") IS DISTINCT FROM (OLD."revokedAt", OLD."revokedBy")) THEN
    RAISE EXCEPTION 'Contact grant renewal requires a new approval' USING ERRCODE = '23514';
  END IF;
  IF OLD."revokedAt" IS NULL AND NEW."revokedAt" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Membership" m WHERE m."schoolId" = NEW."schoolId" AND m.id = NEW."revokedBy"
      AND m."isActive" AND m.role::text = 'SCHOOL_ADMIN' AND upper(btrim(m.designation)) = 'PRINCIPAL'
  ) THEN
    RAISE EXCEPTION 'Contact grant revocation requires an active Principal' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER contact_grant_update_guard BEFORE UPDATE ON "ContactAccessGrant"
FOR EACH ROW EXECUTE FUNCTION schooldb_contact_grant_update_guard();
COMMIT;
