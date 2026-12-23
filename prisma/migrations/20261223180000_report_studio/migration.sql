ALTER TYPE "StrategicWorkflowType" ADD VALUE IF NOT EXISTS 'REPORT_REVIEW';

CREATE TABLE "SavedSchoolReport" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "config" JSONB NOT NULL,
  "schedule" VARCHAR(10) NOT NULL DEFAULT 'NONE',
  "nextRunAt" TIMESTAMP(3),
  "lastRunAt" TIMESTAMP(3),
  "lastJobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SavedSchoolReport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SavedSchoolReport_schedule_check" CHECK ("schedule" IN ('NONE', 'WEEKLY', 'MONTHLY')),
  CONSTRAINT "SavedSchoolReport_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SavedSchoolReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "SavedSchoolReport_schoolId_userId_createdAt_idx" ON "SavedSchoolReport"("schoolId", "userId", "createdAt");
CREATE INDEX "SavedSchoolReport_schedule_nextRunAt_idx" ON "SavedSchoolReport"("schedule", "nextRunAt");
