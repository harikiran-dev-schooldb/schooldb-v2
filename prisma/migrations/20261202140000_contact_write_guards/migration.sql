-- This guard is inactive for STANDARD schools. It rejects new non-null
-- contact values for already restricted schools, including raw SQL imports.
-- Existing non-null values can be cleared; unchanged values can remain during
-- a future verified migration. It is not a cutover or a deletion mechanism.
CREATE FUNCTION schooldb_guard_contact_write() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb;
  restricted boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    old_row := to_jsonb(OLD);
  ELSE
    old_row := '{}'::jsonb;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM "SchoolPrivacyPolicy"
    WHERE "schoolId" = new_row->>'schoolId'
      AND mode::text IN ('SCHOOL_ENCRYPTED', 'NO_COLLECTION')
  ) INTO restricted;
  IF restricted THEN
    FOREACH field_name IN ARRAY TG_ARGV LOOP
      IF new_row->field_name IS NOT NULL
         AND new_row->field_name <> 'null'::jsonb
         AND (TG_OP = 'INSERT'
              OR old_row->>'schoolId' IS DISTINCT FROM new_row->>'schoolId'
              OR old_row->field_name IS DISTINCT FROM new_row->field_name) THEN
        RAISE EXCEPTION 'Plaintext contact writes are disabled for this school.' USING ERRCODE = '23514';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

-- The application already prohibits new restricted-mode transitions.
-- Enforce this directly in PostgreSQL until the full cutover protocol exists.
CREATE FUNCTION schooldb_guard_privacy_cutover() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.mode::text IN ('SCHOOL_ENCRYPTED', 'NO_COLLECTION') THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Contact privacy cutover is not yet enabled.' USING ERRCODE = '23514';
    ELSIF OLD.mode IS DISTINCT FROM NEW.mode OR OLD."schoolId" IS DISTINCT FROM NEW."schoolId" THEN
      RAISE EXCEPTION 'Contact privacy cutover is not yet enabled.' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER schooldb_privacy_cutover_guard
BEFORE INSERT OR UPDATE ON "SchoolPrivacyPolicy"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_privacy_cutover();

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "Student"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('phone', 'alternatePhone', 'email', 'address', 'city', 'district', 'state', 'pincode', 'country', 'fatherPhone', 'fatherEmail', 'motherPhone', 'motherEmail', 'guardianPhone', 'doctorPhone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "Teacher"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('phone', 'alternatePhone', 'email', 'address', 'city', 'district', 'state', 'pincode');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "AdmissionApplication"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('fatherPhone', 'motherPhone', 'guardianPhone', 'email', 'address', 'city', 'district', 'state', 'pincode');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "AdmissionEnquiry"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('mobile');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "TransportVehicle"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('driverPhone', 'attendantPhone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "StudentHealthRecord"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('emergencyContact', 'emergencyPhone', 'physicianPhone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "PickupAuthorization"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('phone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "VisitorLog"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('phone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "SupportTicket"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('parentPhone');

CREATE TRIGGER schooldb_contact_write_guard
BEFORE INSERT OR UPDATE ON "WhatsappRecipient"
FOR EACH ROW EXECUTE FUNCTION schooldb_guard_contact_write('phone', 'recipientName');
