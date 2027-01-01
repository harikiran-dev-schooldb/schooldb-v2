-- Align raw writes/imports with the application boundary. An emergency hold
-- must not be bypassed by leaving/reverting the policy to STANDARD. Existing
-- unchanged values are retained; this migration does not clear any contact.
CREATE OR REPLACE FUNCTION schooldb_guard_contact_write() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb;
  restricted boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN old_row := to_jsonb(OLD);
  ELSE old_row := '{}'::jsonb;
  END IF;
  SELECT
    EXISTS (SELECT 1 FROM "SchoolPrivacyPolicy" WHERE "schoolId"=new_row->>'schoolId' AND mode::text IN ('SCHOOL_ENCRYPTED','NO_COLLECTION'))
    OR EXISTS (SELECT 1 FROM "SchoolPrivacyRollout" WHERE "schoolId"=new_row->>'schoolId' AND ("productionEnabled" OR state::text='EMERGENCY_PROTECTION_HOLD'))
    OR EXISTS (SELECT 1 FROM "PrivacyRolloutEvent" WHERE "schoolId"=new_row->>'schoolId' AND "toState"::text='EMERGENCY_PROTECTION_HOLD')
    INTO restricted;
  IF restricted THEN
    FOREACH field_name IN ARRAY TG_ARGV LOOP
      IF new_row->field_name IS NOT NULL AND new_row->field_name <> 'null'::jsonb
        AND (TG_OP='INSERT' OR old_row->>'schoolId' IS DISTINCT FROM new_row->>'schoolId'
             OR old_row->field_name IS DISTINCT FROM new_row->field_name) THEN
        RAISE EXCEPTION 'Plaintext contact writes are disabled for this school.' USING ERRCODE='23514';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;
