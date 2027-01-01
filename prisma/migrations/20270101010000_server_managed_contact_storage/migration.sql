-- Additive preparation only: no contact is encrypted, cleared or activated by schema deployment.
CREATE TABLE "ServerContactEncryptionState" (
  id text PRIMARY KEY DEFAULT 'contacts' CHECK (id='contacts'),
  phase text NOT NULL CHECK (phase IN ('MIGRATING','ENFORCED')),
  "activeKeyId" text NOT NULL,
  "lookupKeyCommitment" text NOT NULL,
  "verifiedAt" timestamp(3),
  "verificationReport" jsonb,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "StudentHealthRecord" ALTER COLUMN "emergencyContact" TYPE text;

ALTER TABLE "StudentHealthRecord" ALTER COLUMN "emergencyPhone" TYPE text;

ALTER TABLE "StudentHealthRecord" ALTER COLUMN "physicianPhone" TYPE text;

ALTER TABLE "PickupAuthorization" ALTER COLUMN "phone" TYPE text;

ALTER TABLE "VisitorLog" ALTER COLUMN "phone" TYPE text;

ALTER TABLE "CommunicationSenderIdentity" ALTER COLUMN "email" TYPE text;

ALTER TABLE "CommunicationSenderIdentity" ALTER COLUMN "replyTo" TYPE text;

ALTER TABLE "CommunicationMessage" ALTER COLUMN "senderEmail" TYPE text;

ALTER TABLE "EmailIntegration" ALTER COLUMN "mailboxEmail" TYPE text;


-- Enforce normalized uniqueness even though randomized ciphertext changes on
-- every write. The blind token is keyed, not a publicly guessable contact hash.
CREATE UNIQUE INDEX "User_encrypted_email_token_unique" ON "User" ((split_part(email,':',3))) WHERE email LIKE 'sdbc1:%';
CREATE UNIQUE INDEX "WhatsappRecipient_encrypted_phone_token_unique" ON "WhatsappRecipient" ("campaignId",(split_part(phone,':',3))) WHERE phone LIKE 'sdbc1:%';
CREATE UNIQUE INDEX "CommunicationSenderIdentity_encrypted_email_token_unique" ON "CommunicationSenderIdentity" ("schoolId",(split_part(email,':',3))) WHERE email LIKE 'sdbc1:%';
CREATE UNIQUE INDEX "EmailIntegration_encrypted_mailbox_token_unique" ON "EmailIntegration" ("schoolId",(split_part("mailboxEmail",':',3))) WHERE "mailboxEmail" LIKE 'sdbc1:%';

CREATE FUNCTION schooldb_guard_server_contact_storage() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  phase text;
  active_key text;
  field_name text;
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb := CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
  value jsonb;
  ciphertext text;
BEGIN
  SELECT s.phase,s."activeKeyId" INTO phase,active_key FROM "ServerContactEncryptionState" s WHERE id='contacts';
  IF phase IS NULL THEN
    FOREACH field_name IN ARRAY TG_ARGV LOOP
      value:=new_row->field_name;
      IF (jsonb_typeof(value)='string' AND new_row->>field_name LIKE 'sdbc1:%')
        OR (jsonb_typeof(value)='object' AND value ? '_sdbc') THEN
        RAISE EXCEPTION 'Prepare and verify contact migration before encrypted application writes.' USING ERRCODE='23514';
      END IF;
    END LOOP;
    RETURN NEW;
  END IF;
  FOREACH field_name IN ARRAY TG_ARGV LOOP
    value := new_row->field_name;
    IF TG_OP='INSERT' OR value IS DISTINCT FROM old_row->field_name THEN
      IF phase='MIGRATING' AND COALESCE(current_setting('schooldb.contact_migration',true),'')<>'on' THEN
        RAISE EXCEPTION 'Contact writes are paused for verified encryption migration.' USING ERRCODE='23514';
      END IF;
      IF phase IN ('MIGRATING','ENFORCED') AND value IS NOT NULL AND value<>'null'::jsonb THEN
        ciphertext := CASE WHEN jsonb_typeof(value)='string' THEN new_row->>field_name WHEN jsonb_typeof(value)='object' THEN value->>'_sdbc' ELSE NULL END;
        IF ciphertext IS NULL OR ciphertext !~ '^sdbc1:[A-Za-z0-9_-]+:[0-9a-f]{64}:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]*$'
          OR split_part(ciphertext,':',2)<>active_key THEN
          RAISE EXCEPTION 'Encrypted contact storage with the current server key is required.' USING ERRCODE='23514';
        END IF;
      END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

-- Only the fenced maintenance transaction may convert storage bytes without
-- advancing the logical source revision. The conversion engine compares each
-- original plaintext value with an independently read/decrypted stored value.
CREATE OR REPLACE FUNCTION schooldb_fence_contact_source_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  changed boolean := false;
  old_row jsonb := to_jsonb(OLD);
  new_row jsonb := to_jsonb(NEW);
BEGIN
  IF COALESCE(current_setting('schooldb.contact_migration',true),'')='on'
    AND EXISTS (SELECT 1 FROM "ServerContactEncryptionState" WHERE id='contacts' AND phase='MIGRATING')
    AND NEW.id=OLD.id AND NEW."schoolId"=OLD."schoolId" THEN
    NEW."updatedAt" := OLD."updatedAt";
    RETURN NEW;
  END IF;
  FOREACH field_name IN ARRAY TG_ARGV LOOP
    IF old_row->field_name IS DISTINCT FROM new_row->field_name THEN changed:=true; EXIT; END IF;
  END LOOP;
  IF changed THEN NEW."updatedAt" := GREATEST(NEW."updatedAt",OLD."updatedAt"+INTERVAL '1 millisecond',timezone('UTC',clock_timestamp()));
  ELSIF NEW."updatedAt"<OLD."updatedAt" THEN NEW."updatedAt":=OLD."updatedAt";
  END IF;
  RETURN NEW;
END;
$$;

-- An internal storage conversion does not change the plaintext or weaken the
-- school-held Vault boundary. Normal callers remain subject to the hold guard.
CREATE OR REPLACE FUNCTION schooldb_guard_contact_write() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb;
  restricted boolean;
BEGIN
  IF TG_OP='UPDATE' THEN old_row:=to_jsonb(OLD); ELSE old_row:='{}'::jsonb; END IF;
  IF TG_OP='UPDATE' AND COALESCE(current_setting('schooldb.contact_migration',true),'')='on'
    AND EXISTS (SELECT 1 FROM "ServerContactEncryptionState" WHERE id='contacts' AND phase='MIGRATING')
    AND new_row->>'id'=old_row->>'id' AND new_row->>'schoolId'=old_row->>'schoolId' THEN
    RETURN NEW; -- The separate storage trigger still requires current-key ciphertext.
  END IF;
  SELECT
    EXISTS (SELECT 1 FROM "SchoolPrivacyPolicy" WHERE "schoolId"=new_row->>'schoolId' AND mode::text IN ('SCHOOL_ENCRYPTED','NO_COLLECTION'))
    OR EXISTS (SELECT 1 FROM "SchoolPrivacyRollout" WHERE "schoolId"=new_row->>'schoolId' AND ("productionEnabled" OR state::text='EMERGENCY_PROTECTION_HOLD'))
    OR EXISTS (SELECT 1 FROM "PrivacyRolloutEvent" WHERE "schoolId"=new_row->>'schoolId' AND "toState"::text='EMERGENCY_PROTECTION_HOLD') INTO restricted;
  IF restricted THEN
    FOREACH field_name IN ARRAY TG_ARGV LOOP
      IF new_row->field_name IS NOT NULL AND new_row->field_name<>'null'::jsonb
        AND (TG_OP='INSERT' OR old_row->>'schoolId' IS DISTINCT FROM new_row->>'schoolId' OR old_row->field_name IS DISTINCT FROM new_row->field_name) THEN
        RAISE EXCEPTION 'Plaintext contact writes are disabled for this school.' USING ERRCODE='23514';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "Student" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('phone','alternatePhone','email','address','city','district','state','pincode','country','fatherPhone','fatherEmail','motherPhone','motherEmail','guardianPhone','doctorPhone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "Teacher" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('phone','alternatePhone','email','address','city','district','state','pincode');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "AdmissionApplication" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('fatherPhone','motherPhone','guardianPhone','email','address','city','district','state','pincode');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "AdmissionEnquiry" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('mobile');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "TransportVehicle" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('driverPhone','attendantPhone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "StudentHealthRecord" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('emergencyContact','emergencyPhone','physicianPhone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "PickupAuthorization" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('phone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "VisitorLog" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('phone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "SupportTicket" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('parentPhone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "WhatsappRecipient" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('phone','recipientName');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "User" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('email','phone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "Membership" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('loginEmail');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "CommunicationSenderIdentity" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('email','replyTo');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "CommunicationMessage" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('senderEmail');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "EmailIntegration" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('mailboxEmail');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "BusinessLead" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('email','phone');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "BusinessDocument" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('contactEmail');

CREATE TRIGGER schooldb_server_contact_storage_guard BEFORE INSERT OR UPDATE ON "SchoolAdministrationProfile" FOR EACH ROW EXECUTE FUNCTION schooldb_guard_server_contact_storage('profile');
