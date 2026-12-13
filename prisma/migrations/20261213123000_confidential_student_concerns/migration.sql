-- Additive only: existing student and fee rows are unchanged.
CREATE TABLE "ConfidentialStudentConcern" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "observation" VARCHAR(1000) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "reportedByUserId" TEXT NOT NULL,
    "reviewedByUserId" TEXT,
    "followUpDate" DATE,
    "actionNote" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConfidentialStudentConcern_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ConfidentialStudentConcern_schoolId_studentId_fkey" FOREIGN KEY ("schoolId", "studentId") REFERENCES "Student"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ConfidentialStudentConcern_schoolId_studentId_createdAt_idx" ON "ConfidentialStudentConcern"("schoolId", "studentId", "createdAt");
CREATE INDEX "ConfidentialStudentConcern_schoolId_status_followUpDate_idx" ON "ConfidentialStudentConcern"("schoolId", "status", "followUpDate");
