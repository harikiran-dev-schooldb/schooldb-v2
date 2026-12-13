-- Additive: no existing student numbers, receipt amounts, or allocations change.
ALTER TABLE "Student" ADD COLUMN "archivedAdmissionNo" TEXT, ADD COLUMN "admissionNumberReused" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "admissionNumberReleasedAt" TIMESTAMP(3);
ALTER TABLE "FeePayment" ADD COLUMN "receiptContext" JSONB;
CREATE FUNCTION schooldb_receipt_context(enrollment_id TEXT, school_id TEXT, capture_source TEXT) RETURNS JSONB LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('admissionNo', COALESCE(s."archivedAdmissionNo",s."admissionNo"), 'studentName',s."fullName",'className',c.name,'sectionName',sec.name,'academicYearName',y.name,'source',capture_source)
  FROM "StudentEnrollment" e JOIN "Student" s ON s.id=e."studentId" AND s."schoolId"=e."schoolId"
  JOIN "Class" c ON c.id=e."classId" JOIN "Section" sec ON sec.id=e."sectionId" JOIN "AcademicYear" y ON y.id=e."academicYearId"
  WHERE e.id=enrollment_id AND e."schoolId"=school_id;
$$;
CREATE FUNCTION schooldb_receipt_context_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    NEW."receiptContext" := schooldb_receipt_context(NEW."studentEnrollmentId",NEW."schoolId",'AT_ISSUE');
  ELSE
    IF OLD."receiptContext" IS NOT NULL AND NEW."receiptContext" IS DISTINCT FROM OLD."receiptContext" THEN RAISE EXCEPTION 'Receipt context is immutable'; END IF;
    IF OLD."receiptContext" IS NULL AND NEW."receiptContext" IS NOT NULL THEN
      NEW."receiptContext" := schooldb_receipt_context(OLD."studentEnrollmentId",OLD."schoolId",'BEFORE_CORRECTION');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER fee_receipt_context_guard BEFORE INSERT OR UPDATE ON "FeePayment" FOR EACH ROW EXECUTE FUNCTION schooldb_receipt_context_guard();
CREATE FUNCTION schooldb_admission_archive_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF OLD."archivedAdmissionNo" IS NOT NULL AND (NEW."admissionNo" IS DISTINCT FROM OLD."admissionNo" OR NEW."archivedAdmissionNo" IS DISTINCT FROM OLD."archivedAdmissionNo" OR NEW."admissionNumberReleasedAt" IS DISTINCT FROM OLD."admissionNumberReleasedAt" OR NEW.status <> 'INACTIVE') THEN RAISE EXCEPTION 'Archived admission identity is immutable'; END IF;
    IF OLD."admissionNumberReused" AND (NOT NEW."admissionNumberReused" OR (NEW."admissionNo" IS DISTINCT FROM OLD."admissionNo" AND NEW."archivedAdmissionNo" IS NULL)) THEN RAISE EXCEPTION 'Reused admission identity cannot be overwritten'; END IF;
  END IF;
  IF NEW."archivedAdmissionNo" IS NOT NULL THEN
    IF NEW.status <> 'INACTIVE' OR NEW."admissionNumberReleasedAt" IS NULL OR NEW."admissionNo" <> ('ARCHIVED-' || NEW.id) THEN RAISE EXCEPTION 'Invalid archived admission identity'; END IF;
  ELSIF NEW."admissionNumberReleasedAt" IS NOT NULL THEN RAISE EXCEPTION 'Invalid release timestamp';
  ELSIF upper(NEW."admissionNo") LIKE 'ARCHIVED-%' THEN
    IF TG_OP='INSERT' THEN RAISE EXCEPTION 'Reserved archived admission number'; END IF;
    IF NEW."admissionNo" IS DISTINCT FROM OLD."admissionNo" THEN RAISE EXCEPTION 'Reserved archived admission number'; END IF;
  END IF;
  IF NEW."admissionNumberReused" AND NEW."archivedAdmissionNo" IS NULL AND NOT EXISTS (
    SELECT 1 FROM "Student" prior WHERE prior."schoolId"=NEW."schoolId" AND prior."archivedAdmissionNo"=NEW."admissionNo" AND prior.id<>NEW.id
  ) THEN RAISE EXCEPTION 'Reused admission number requires an archived predecessor'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER admission_archive_guard BEFORE INSERT OR UPDATE ON "Student" FOR EACH ROW EXECUTE FUNCTION schooldb_admission_archive_guard();

CREATE FUNCTION schooldb_archive_enrollment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.active AND EXISTS(SELECT 1 FROM "Student" s WHERE s.id=NEW."studentId" AND s."schoolId"=NEW."schoolId" AND s."archivedAdmissionNo" IS NOT NULL) THEN
    RAISE EXCEPTION 'Released admission cannot be enrolled again';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER archive_enrollment_guard BEFORE INSERT OR UPDATE ON "StudentEnrollment" FOR EACH ROW EXECUTE FUNCTION schooldb_archive_enrollment_guard();
