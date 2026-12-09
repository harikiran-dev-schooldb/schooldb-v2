CREATE TYPE "ApaarWorkflowStatus" AS ENUM (
  'NOT_SUBMITTED',
  'SUBMITTED',
  'GENERATED',
  'REJECTED'
);

CREATE TABLE "StudentApaarWorkflow" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "status" "ApaarWorkflowStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
  "submissionReference" VARCHAR(500),
  "rejectionReason" VARCHAR(1000),
  "submittedAt" TIMESTAMP(3),
  "generatedAt" TIMESTAMP(3),
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentApaarWorkflow_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentApaarWorkflow_studentId_key"
  ON "StudentApaarWorkflow"("studentId");
CREATE UNIQUE INDEX "StudentApaarWorkflow_schoolId_studentId_key"
  ON "StudentApaarWorkflow"("schoolId", "studentId");
CREATE INDEX "StudentApaarWorkflow_schoolId_status_updatedAt_idx"
  ON "StudentApaarWorkflow"("schoolId", "status", "updatedAt" DESC);

ALTER TABLE "StudentApaarWorkflow"
  ADD CONSTRAINT "StudentApaarWorkflow_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StudentApaarWorkflow_studentId_fkey"
  FOREIGN KEY ("schoolId", "studentId") REFERENCES "Student"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StudentApaarWorkflow_updatedByUserId_fkey"
  FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
