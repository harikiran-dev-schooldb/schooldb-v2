-- Source revisions must advance for any tracked contact change, including raw
-- SQL imports which do not use Prisma's @updatedAt. Never copy or delete data.
CREATE FUNCTION schooldb_fence_contact_source_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  changed boolean := false;
  old_row jsonb := to_jsonb(OLD);
  new_row jsonb := to_jsonb(NEW);
BEGIN
  FOREACH field_name IN ARRAY TG_ARGV LOOP
    IF old_row->field_name IS DISTINCT FROM new_row->field_name THEN
      changed := true;
      EXIT;
    END IF;
  END LOOP;
  IF changed THEN
    NEW."updatedAt" := GREATEST(NEW."updatedAt", OLD."updatedAt" + INTERVAL '1 millisecond', timezone('UTC', clock_timestamp()));
  ELSIF NEW."updatedAt" < OLD."updatedAt" THEN
    NEW."updatedAt" := OLD."updatedAt";
  END IF;
  RETURN NEW;
END;
$$;

-- The same fence protects ciphertext and staged batches. Changing bytes or
-- binding fields invalidates module/staging review receipts. Student receipts
-- become stale via the monotonic record revision.
CREATE FUNCTION schooldb_fence_ciphertext_revision() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  field_name text;
  changed boolean := false;
  old_row jsonb := to_jsonb(OLD);
  new_row jsonb := to_jsonb(NEW);
BEGIN
  FOREACH field_name IN ARRAY TG_ARGV LOOP
    IF old_row->field_name IS DISTINCT FROM new_row->field_name THEN
      changed := true;
      EXIT;
    END IF;
  END LOOP;
  IF changed THEN
    NEW."updatedAt" := GREATEST(NEW."updatedAt", OLD."updatedAt" + INTERVAL '1 millisecond', timezone('UTC', clock_timestamp()));
    IF TG_TABLE_NAME <> 'EncryptedStudentData' THEN
      NEW := jsonb_populate_record(NEW, '{"verifiedAt":null}'::jsonb);
    END IF;
  ELSIF NEW."updatedAt" < OLD."updatedAt" THEN
    NEW."updatedAt" := OLD."updatedAt";
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "Student"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'phone', 'alternatePhone', 'email', 'address', 'city', 'district', 'state', 'pincode', 'country', 'fatherPhone', 'fatherEmail', 'motherPhone', 'motherEmail', 'guardianPhone', 'doctorPhone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "Teacher"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'phone', 'alternatePhone', 'email', 'address', 'city', 'district', 'state', 'pincode');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "AdmissionApplication"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'fatherPhone', 'motherPhone', 'guardianPhone', 'email', 'address', 'city', 'district', 'state', 'pincode');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "AdmissionEnquiry"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'mobile');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "TransportVehicle"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'driverPhone', 'attendantPhone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "StudentHealthRecord"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'emergencyContact', 'emergencyPhone', 'physicianPhone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "PickupAuthorization"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'phone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "VisitorLog"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'phone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "SupportTicket"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'parentPhone');

CREATE TRIGGER schooldb_source_revision_fence BEFORE UPDATE ON "WhatsappRecipient"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_contact_source_revision('id', 'schoolId', 'phone', 'recipientName');

CREATE TRIGGER schooldb_ciphertext_revision_fence BEFORE UPDATE ON "EncryptedStudentData"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_ciphertext_revision('id', 'schoolId', 'studentId', 'category', 'ciphertext', 'nonce', 'algorithm', 'formatVersion', 'keyVersion');

CREATE TRIGGER schooldb_ciphertext_revision_fence BEFORE UPDATE ON "EncryptedModuleContact"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_ciphertext_revision('id', 'schoolId', 'teacherId', 'admissionApplicationId', 'admissionEnquiryId', 'transportVehicleId', 'studentHealthRecordId', 'pickupAuthorizationId', 'visitorLogId', 'supportTicketId', 'whatsappRecipientId', 'keyVersionId', 'sourceUpdatedAt', 'ciphertext', 'nonce', 'formatVersion');

CREATE TRIGGER schooldb_ciphertext_revision_fence BEFORE UPDATE ON "VaultKeyRotationRecord"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_ciphertext_revision('id', 'schoolId', 'keyVersionId', 'recordId', 'studentId', 'category', 'sourceKeyVersion', 'sourceUpdatedAt', 'ciphertext', 'nonce', 'algorithm', 'formatVersion');

CREATE TRIGGER schooldb_ciphertext_revision_fence BEFORE UPDATE ON "ModuleContactRotation"
FOR EACH ROW EXECUTE FUNCTION schooldb_fence_ciphertext_revision('id', 'schoolId', 'keyVersionId', 'recordId', 'sourceKeyVersionId', 'sourceUpdatedAt', 'ciphertext', 'nonce');
