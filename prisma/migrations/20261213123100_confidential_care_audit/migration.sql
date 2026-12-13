-- Separate confidential audit, without copying observation or action-note contents.
CREATE TABLE "ConfidentialStudentCareAudit" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT,
    "concernId" TEXT,
    "actorUserId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "action" VARCHAR(20) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConfidentialStudentCareAudit_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ConfidentialStudentCareAudit_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ConfidentialStudentCareAudit_schoolId_studentId_createdAt_idx" ON "ConfidentialStudentCareAudit"("schoolId", "studentId", "createdAt");
CREATE INDEX "ConfidentialStudentCareAudit_schoolId_createdAt_idx" ON "ConfidentialStudentCareAudit"("schoolId", "createdAt");
