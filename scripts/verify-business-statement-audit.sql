-- Run only on an isolated validation database with demo school and the migration applied.
DO $$
DECLARE
  demo_id text;
  other_id text := 'audit_validation_' || gen_random_uuid()::text;
  before_count bigint;
BEGIN
  SELECT id INTO STRICT demo_id FROM public."School" WHERE slug='demo';
  SELECT count(*) INTO before_count FROM public."AuditLog" WHERE "entityType"='audit_validation_rows';
  BEGIN
    INSERT INTO public."School" (id,name,slug,"updatedAt") VALUES(other_id,'Synthetic audit validation',other_id,timezone('UTC',now()));
    CREATE TEMP TABLE audit_validation_rows (id text PRIMARY KEY, "schoolId" text NOT NULL, secret text);
    CREATE TRIGGER audit_test_insert AFTER INSERT ON audit_validation_rows REFERENCING NEW TABLE AS audit_new FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement('SYSTEM');
    CREATE TRIGGER audit_test_update AFTER UPDATE ON audit_validation_rows REFERENCING OLD TABLE AS audit_old NEW TABLE AS audit_new FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement('SYSTEM');
    CREATE TRIGGER audit_test_delete AFTER DELETE ON audit_validation_rows REFERENCING OLD TABLE AS audit_old FOR EACH STATEMENT EXECUTE FUNCTION public.schooldb_audit_business_statement('SYSTEM');
    INSERT INTO audit_validation_rows VALUES ('a',demo_id,'never-log-this'),('b',demo_id,'never-log-this'),('c',other_id,'never-log-this');
    UPDATE audit_validation_rows SET secret='never-log-this-either';
    DELETE FROM audit_validation_rows;
    IF (SELECT count(*) FROM public."AuditLog" WHERE "entityType"='audit_validation_rows' AND "schoolId"=demo_id AND metadata='{"source":"DATABASE_STATEMENT","affectedRows":2}'::jsonb AND "actorUserId" IS NULL)<>3 THEN RAISE EXCEPTION 'Incorrect demo events'; END IF;
    IF (SELECT count(*) FROM public."AuditLog" WHERE "entityType"='audit_validation_rows' AND "schoolId"=other_id AND metadata='{"source":"DATABASE_STATEMENT","affectedRows":1}'::jsonb AND "actorUserId" IS NULL)<>3 THEN RAISE EXCEPTION 'Incorrect second tenant events'; END IF;
    IF (SELECT count(DISTINCT action) FROM public."AuditLog" WHERE "entityType"='audit_validation_rows')<>3 THEN RAISE EXCEPTION 'Mutation type coverage failed'; END IF;
    IF EXISTS (SELECT 1 FROM public."AuditLog" WHERE "entityType"='audit_validation_rows' AND (summary LIKE '%never-log%' OR metadata::text LIKE '%never-log%')) THEN RAISE EXCEPTION 'Sensitive value leaked'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='rollback synthetic test';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
  IF (SELECT count(*) FROM public."AuditLog" WHERE "entityType"='audit_validation_rows')<>before_count OR EXISTS(SELECT 1 FROM public."School" WHERE id=other_id) THEN RAISE EXCEPTION 'Rollback failed'; END IF;
END $$;
