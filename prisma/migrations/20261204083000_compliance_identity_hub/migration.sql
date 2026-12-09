CREATE TYPE "AttendanceComplianceCaseStatus" AS ENUM (
  'OPEN',
  'NOTICE_SENT',
  'ACKNOWLEDGED',
  'RESOLVED'
);

CREATE TYPE "AttendanceNoticeChannel" AS ENUM (
  'EMAIL',
  'WHATSAPP',
  'REGISTERED_POST',
  'IN_PERSON',
  'OTHER'
);

CREATE TABLE "AttendanceComplianceCase" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "threshold" DECIMAL(5, 2) NOT NULL,
  "attendancePercentage" DECIMAL(5, 2) NOT NULL,
  "markedSessions" INTEGER NOT NULL,
  "status" "AttendanceComplianceCaseStatus" NOT NULL DEFAULT 'OPEN',
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttendanceComplianceCase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AttendanceComplianceNotice" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "channel" "AttendanceNoticeChannel" NOT NULL,
  "recipientMasked" TEXT,
  "evidenceReference" VARCHAR(500),
  "notes" VARCHAR(1000),
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acknowledgedAt" TIMESTAMP(3),
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceComplianceNotice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AttendanceComplianceCase_enrollmentId_key"
  ON "AttendanceComplianceCase"("enrollmentId");
CREATE INDEX "AttendanceComplianceCase_schoolId_academicYearId_status_idx"
  ON "AttendanceComplianceCase"("schoolId", "academicYearId", "status");
CREATE INDEX "AttendanceComplianceCase_schoolId_updatedAt_idx"
  ON "AttendanceComplianceCase"("schoolId", "updatedAt" DESC);
CREATE INDEX "AttendanceComplianceNotice_schoolId_sentAt_idx"
  ON "AttendanceComplianceNotice"("schoolId", "sentAt" DESC);
CREATE INDEX "AttendanceComplianceNotice_caseId_sentAt_idx"
  ON "AttendanceComplianceNotice"("caseId", "sentAt" DESC);

ALTER TABLE "AttendanceComplianceCase"
  ADD CONSTRAINT "AttendanceComplianceCase_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceComplianceCase"
  ADD CONSTRAINT "AttendanceComplianceCase_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceComplianceCase"
  ADD CONSTRAINT "AttendanceComplianceCase_enrollmentId_fkey"
  FOREIGN KEY ("enrollmentId") REFERENCES "StudentEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceComplianceNotice"
  ADD CONSTRAINT "AttendanceComplianceNotice_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceComplianceNotice"
  ADD CONSTRAINT "AttendanceComplianceNotice_caseId_fkey"
  FOREIGN KEY ("caseId") REFERENCES "AttendanceComplianceCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceComplianceNotice"
  ADD CONSTRAINT "AttendanceComplianceNotice_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
