CREATE TABLE "StudentContactMigrationReview" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "recordId" TEXT NOT NULL,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "recordUpdatedAt" TIMESTAMP(3) NOT NULL,
  "keyVersion" INTEGER NOT NULL,
  "outcome" VARCHAR(12) NOT NULL,
  "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentContactMigrationReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentContactMigrationReview_outcome_check" CHECK ("outcome" IN ('MATCH','MISMATCH','UNREADABLE')),
  CONSTRAINT "StudentContactMigrationReview_schoolId_recordId_fkey" FOREIGN KEY ("schoolId","recordId") REFERENCES "EncryptedStudentData"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StudentContactMigrationReview_schoolId_recordId_key" ON "StudentContactMigrationReview"("schoolId","recordId");
