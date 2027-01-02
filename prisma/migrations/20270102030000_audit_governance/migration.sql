ALTER TABLE "AuditLog" ADD COLUMN "actorDesignation" TEXT, ADD COLUMN "approvalRef" TEXT,
  ADD COLUMN "correlationId" TEXT, ADD COLUMN "outcome" TEXT NOT NULL DEFAULT 'SUCCESS';
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_outcome_check" CHECK ("outcome" IN ('SUCCESS', 'DENIED', 'UNCERTAIN'));
CREATE INDEX "AuditLog_schoolId_correlationId_idx" ON "AuditLog"("schoolId", "correlationId");
CREATE INDEX "AuditLog_schoolId_outcome_createdAt_idx" ON "AuditLog"("schoolId", "outcome", "createdAt" DESC);

-- Annotate only the new outcome field for unambiguous historical failures.
UPDATE "AuditLog" SET outcome = 'DENIED' WHERE action IN ('AUTHORIZATION_DENIED','OTP_VERIFICATION_FAILED');

CREATE FUNCTION schooldb_audit_text(value TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
 SELECT left(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
  value, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[protected]', 'g'),
  '(\+?91[ -]?)?[6-9][0-9]{9}', '[protected]', 'g'),
  'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', '[protected]', 'g'),
  '(Bearer[ ]+|password[ ]*[:=][ ]*|otp[ ]*[:=][ ]*|recovery[ ]*code[ ]*[:=][ ]*|token[ ]*[:=][ ]*|secret[ ]*[:=][ ]*)[^ ,;]+', '[protected]', 'gi'), 1000)
$$;
CREATE FUNCTION schooldb_audit_scrub(value JSONB, depth INTEGER DEFAULT 0) RETURNS JSONB LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE result JSONB; entry RECORD;
BEGIN
 IF value IS NULL THEN RETURN NULL; END IF;
 IF depth > 8 THEN RETURN '"[protected]"'::jsonb; END IF;
 IF jsonb_typeof(value) = 'object' THEN
  result := '{}'::jsonb;
  FOR entry IN SELECT key, val FROM jsonb_each(value) AS e(key,val) LIMIT 100 LOOP
   result := result || jsonb_build_object(entry.key, CASE WHEN entry.key ~* 'password|passphrase|otp|passcode|pin.?code|verification.?code|one.?time|token|secret|private.?key|api.?key|encryption.?key|recovery|wrapped.?key|ciphertext|decrypted|phone|mobile|email|address|contact.?value|authorization|cookie' AND jsonb_typeof(entry.val) <> 'boolean' THEN '"[protected]"'::jsonb ELSE schooldb_audit_scrub(entry.val, depth + 1) END);
  END LOOP;
  RETURN result;
 ELSIF jsonb_typeof(value) = 'array' THEN
  SELECT COALESCE(jsonb_agg(schooldb_audit_scrub(val, depth + 1)), '[]'::jsonb) INTO result FROM (SELECT val FROM jsonb_array_elements(value) AS e(val) LIMIT 1000) AS a;
  RETURN result;
 ELSIF jsonb_typeof(value) = 'string' THEN RETURN to_jsonb(schooldb_audit_text(value #>> '{}'));
 ELSE RETURN value; END IF;
END $$;
CREATE FUNCTION schooldb_audit_insert_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.metadata := schooldb_audit_scrub(NEW.metadata);
 NEW.summary := schooldb_audit_text(NEW.summary);
 NEW."actorName" := schooldb_audit_text(NEW."actorName");
 NEW."correlationId" := COALESCE(NEW."correlationId", 'db:' || txid_current()::text);
 IF NEW."actorUserId" IS NOT NULL AND NEW."actorDesignation" IS NULL THEN
  SELECT designation INTO NEW."actorDesignation" FROM "Membership" WHERE "schoolId" = NEW."schoolId" AND "userId" = NEW."actorUserId" LIMIT 1;
 END IF;
 NEW."actorDesignation" := schooldb_audit_text(NEW."actorDesignation");
 IF NEW."entityType" = 'FINANCIAL_APPROVAL' AND NEW."approvalRef" IS NULL THEN NEW."approvalRef" := NEW."entityId"; END IF;
 IF NEW.action IN ('AUTHORIZATION_DENIED','OTP_VERIFICATION_FAILED') THEN NEW.outcome := 'DENIED'; END IF;
 IF NEW.action LIKE '%UNCERTAIN' THEN NEW.outcome := 'UNCERTAIN'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER schooldb_audit_insert_guard BEFORE INSERT ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION schooldb_audit_insert_guard();
CREATE FUNCTION schooldb_audit_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE keep_days INTEGER; legal_hold BOOLEAN;
BEGIN
 -- No application GUC or request flag can authorize retention deletion.
 -- This separately provisioned maintenance role is intentionally NOT created here.
 IF TG_OP = 'DELETE' AND current_user = 'schooldb_audit_retention' THEN
  SELECT "securityAuditDays", "legalHoldEnabled" INTO keep_days, legal_hold FROM "SchoolDataRetentionPolicy" WHERE "schoolId" = OLD."schoolId";
  IF COALESCE(legal_hold, true) = false AND OLD."createdAt" < now() - make_interval(days => GREATEST(COALESCE(keep_days,2555),365)) THEN RETURN OLD; END IF;
 END IF;
 RAISE EXCEPTION 'Audit records are append-only' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER schooldb_audit_immutable BEFORE UPDATE OR DELETE ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION schooldb_audit_immutable();
CREATE TRIGGER schooldb_audit_no_truncate BEFORE TRUNCATE ON "AuditLog" FOR EACH STATEMENT EXECUTE FUNCTION schooldb_audit_immutable();
