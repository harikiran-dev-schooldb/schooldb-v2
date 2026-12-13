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
CREATE INDEX "FeeTermBalanceSnapshot_schoolId_academicYearId_termName_capt_idx" ON "FeeTermBalanceSnapshot"("schoolId", "academicYearId", "termName", "capturedAt");
CREATE FUNCTION schooldb_fee_term_snapshot_no_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Fee term closing snapshots cannot be updated';
END;
$$;
CREATE TRIGGER fee_term_snapshot_no_update BEFORE UPDATE ON "FeeTermBalanceSnapshot" FOR EACH ROW EXECUTE FUNCTION schooldb_fee_term_snapshot_no_update();
