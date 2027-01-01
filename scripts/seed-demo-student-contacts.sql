-- Demo-only, idempotent sample data. Values starting 000 are deliberately not
-- valid Indian mobiles: they cannot provision OTP accounts or be messaged.
-- Test on an isolated branch first. Never run after encryption preparation.
DO $seed$
DECLARE
  demo_id text;
  seed_ids text[];
  expected_count integer;
  changed_count integer;
  preserved_rows jsonb;
  other_fields jsonb;
  vault_rows jsonb;
BEGIN
  PERFORM set_config('lock_timeout', '5s', true);
  PERFORM set_config('statement_timeout', '30s', true);
  PERFORM pg_advisory_xact_lock(hashtext('schooldb:demo-contact-samples:v1'));
  SELECT id INTO STRICT demo_id FROM "School" WHERE slug = 'demo' FOR UPDATE;
  IF EXISTS (SELECT 1 FROM "ServerContactEncryptionState") THEN
    RAISE EXCEPTION 'Sample seeding refused: server contact encryption has been prepared.';
  END IF;
  IF EXISTS (SELECT 1 FROM "SchoolPrivacyPolicy" WHERE "schoolId"=demo_id AND mode<>'STANDARD')
     OR EXISTS (SELECT 1 FROM "SchoolPrivacyRollout" WHERE "schoolId"=demo_id AND ("productionEnabled" OR state='EMERGENCY_PROTECTION_HOLD'))
     OR EXISTS (SELECT 1 FROM "PrivacyRolloutEvent" WHERE "schoolId"=demo_id AND "toState"='EMERGENCY_PROTECTION_HOLD') THEN
    RAISE EXCEPTION 'Sample seeding refused: the school requires protected contact collection.';
  END IF;

  -- Skip the entire student when any phone, linked-parent phone or school-held
  -- Vault contact already exists. Lock candidates and recheck at mutation time.
  SELECT coalesce(array_agg(candidate.id ORDER BY candidate.id), ARRAY[]::text[]) INTO seed_ids
  FROM (
    SELECT st.id FROM "Student" st
    WHERE st."schoolId"=demo_id
      AND nullif(trim(st.phone),'') IS NULL
      AND nullif(trim(st."alternatePhone"),'') IS NULL
      AND nullif(trim(st."fatherPhone"),'') IS NULL
      AND nullif(trim(st."motherPhone"),'') IS NULL
      AND nullif(trim(st."guardianPhone"),'') IS NULL
      AND NOT EXISTS (SELECT 1 FROM "EncryptedStudentData" e WHERE e."schoolId"=demo_id AND e."studentId"=st.id AND e.category='CONTACT')
      AND NOT EXISTS (SELECT 1 FROM "ParentStudentLink" l JOIN "User" u ON u.id=l."parentUserId" WHERE l."schoolId"=demo_id AND l."studentId"=st.id AND l.active AND nullif(trim(u.phone),'') IS NOT NULL)
    FOR UPDATE OF st
  ) candidate;
  expected_count := cardinality(seed_ids);
  SELECT coalesce(jsonb_agg(to_jsonb(st) ORDER BY st.id),'[]'::jsonb) INTO preserved_rows
    FROM "Student" st WHERE NOT (st.id=ANY(seed_ids));
  SELECT coalesce(jsonb_agg(to_jsonb(st)-'phone'-'updatedAt' ORDER BY st.id),'[]'::jsonb) INTO other_fields FROM "Student" st;
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]'::jsonb) INTO vault_rows FROM "EncryptedStudentData" e;

  WITH candidates AS (
    SELECT id, ordinal FROM unnest(seed_ids) WITH ORDINALITY AS ids(id, ordinal)
  ), available AS (
    SELECT lpad(n::text,10,'0') AS phone, n
    FROM generate_series(1, expected_count+1000) n
    WHERE NOT EXISTS (SELECT 1 FROM "Student" st WHERE st.phone=lpad(n::text,10,'0'))
    ORDER BY n LIMIT expected_count
  ), numbered AS (
    SELECT phone, row_number() OVER (ORDER BY n) AS ordinal FROM available
  )
  UPDATE "Student" st SET phone=numbered.phone, "updatedAt"=CURRENT_TIMESTAMP
  FROM candidates JOIN numbered USING (ordinal)
  WHERE st.id=candidates.id AND st."schoolId"=demo_id
    AND nullif(trim(st.phone),'') IS NULL
    AND nullif(trim(st."alternatePhone"),'') IS NULL
    AND nullif(trim(st."fatherPhone"),'') IS NULL
    AND nullif(trim(st."motherPhone"),'') IS NULL
    AND nullif(trim(st."guardianPhone"),'') IS NULL
    AND NOT EXISTS (SELECT 1 FROM "EncryptedStudentData" e WHERE e."schoolId"=demo_id AND e."studentId"=st.id AND e.category='CONTACT');
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count<>expected_count THEN RAISE EXCEPTION 'Candidate contacts changed; transaction rolled back.'; END IF;

  -- Exact comparisons, not only counts. Existing contacts and other schools are
  -- unchanged, and the only allowed student changes are phone and updatedAt.
  IF preserved_rows IS DISTINCT FROM (SELECT coalesce(jsonb_agg(to_jsonb(st) ORDER BY st.id),'[]'::jsonb) FROM "Student" st WHERE NOT (st.id=ANY(seed_ids)))
     OR other_fields IS DISTINCT FROM (SELECT coalesce(jsonb_agg(to_jsonb(st)-'phone'-'updatedAt' ORDER BY st.id),'[]'::jsonb) FROM "Student" st)
     OR vault_rows IS DISTINCT FROM (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]'::jsonb) FROM "EncryptedStudentData" e) THEN
    RAISE EXCEPTION 'Preservation check failed; transaction rolled back.';
  END IF;
  IF EXISTS (SELECT 1 FROM "Student" st WHERE st.id=ANY(seed_ids) AND st.phone !~ '^000[0-9]{7}$') THEN
    RAISE EXCEPTION 'Unexpected sample format; transaction rolled back.';
  END IF;
  RAISE NOTICE 'Demo contacts seeded: %, existing contacts and Vault records preserved.', changed_count;
END
$seed$;
