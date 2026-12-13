CREATE TABLE "FeeTermBalanceSnapshot" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "academicYearId" TEXT NOT NULL,
  "academicYearName" TEXT NOT NULL,
  "termName" TEXT NOT NULL,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "capturedByUserId" TEXT NOT NULL,
  "rows" JSONB NOT NULL,
  "rowCount" INTEGER NOT NULL CHECK ("rowCount" > 0 AND "rowCount" <= 5000),
  CONSTRAINT "FeeTermBalanceSnapshot_rows_check" CHECK (jsonb_typeof("rows") = 'array' AND jsonb_array_length("rows") = "rowCount")
);
CREATE INDEX "fee_term_snapshot_scope_idx" ON "FeeTermBalanceSnapshot"("schoolId", "academicYearId", "termName", "capturedAt");
CREATE FUNCTION schooldb_fee_term_snapshot_no_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' AND NOT EXISTS(SELECT 1 FROM "School" WHERE id=OLD."schoolId") THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Fee term closing snapshots cannot be modified';
END;
$$;
CREATE TRIGGER fee_term_snapshot_no_update BEFORE UPDATE OR DELETE ON "FeeTermBalanceSnapshot" FOR EACH ROW EXECUTE FUNCTION schooldb_fee_term_snapshot_no_update();

CREATE FUNCTION schooldb_fee_term_snapshot_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM "AcademicYear" WHERE id=NEW."academicYearId" AND "schoolId"=NEW."schoolId") THEN RAISE EXCEPTION 'Snapshot academic year must belong to school'; END IF;
  NEW."capturedAt" := CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER fee_term_snapshot_scope BEFORE INSERT ON "FeeTermBalanceSnapshot" FOR EACH ROW EXECUTE FUNCTION schooldb_fee_term_snapshot_scope();
