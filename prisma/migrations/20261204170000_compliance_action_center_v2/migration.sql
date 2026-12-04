CREATE TYPE "ComplianceDeliveryStatus" AS ENUM ('RECORDED', 'QUEUED', 'SENT', 'FAILED');
CREATE TYPE "StudentConsentKind" AS ENUM ('APAAR');
CREATE TYPE "StudentConsentStatus" AS ENUM ('PENDING', 'RECEIVED', 'DECLINED', 'NOT_REQUIRED');
CREATE TYPE "ComplianceDeadlineCategory" AS ENUM ('UDISE', 'APAAR', 'ATTENDANCE', 'BOARD', 'OTHER');
CREATE TYPE "ComplianceDeadlineStatus" AS ENUM ('UPCOMING', 'COMPLETED', 'CANCELLED');

ALTER TABLE "AttendanceComplianceNotice"
  ADD COLUMN "deliveryStatus" "ComplianceDeliveryStatus" NOT NULL DEFAULT 'RECORDED',
  ADD COLUMN "providerReference" VARCHAR(500),
  ADD COLUMN "deliveryError" VARCHAR(1000);

CREATE TABLE "StudentComplianceConsent" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "kind" "StudentConsentKind" NOT NULL DEFAULT 'APAAR',
  "status" "StudentConsentStatus" NOT NULL DEFAULT 'PENDING',
  "evidenceReference" VARCHAR(500),
  "notes" VARCHAR(1000),
  "receivedAt" TIMESTAMP(3),
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentComplianceConsent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ComplianceDeadline" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "category" "ComplianceDeadlineCategory" NOT NULL,
  "dueDate" DATE NOT NULL,
  "status" "ComplianceDeadlineStatus" NOT NULL DEFAULT 'UPCOMING',
  "notes" VARCHAR(1000),
  "completedAt" TIMESTAMP(3),
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ComplianceDeadline_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentComplianceConsent_academicYearId_studentId_kind_key"
  ON "StudentComplianceConsent"("academicYearId", "studentId", "kind");
CREATE INDEX "StudentComplianceConsent_schoolId_academicYearId_status_idx"
  ON "StudentComplianceConsent"("schoolId", "academicYearId", "status");
CREATE INDEX "ComplianceDeadline_schoolId_academicYearId_dueDate_idx"
  ON "ComplianceDeadline"("schoolId", "academicYearId", "dueDate");
CREATE INDEX "ComplianceDeadline_schoolId_status_dueDate_idx"
  ON "ComplianceDeadline"("schoolId", "status", "dueDate");

ALTER TABLE "StudentComplianceConsent"
  ADD CONSTRAINT "StudentComplianceConsent_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StudentComplianceConsent_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StudentComplianceConsent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StudentComplianceConsent_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ComplianceDeadline"
  ADD CONSTRAINT "ComplianceDeadline_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ComplianceDeadline_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ComplianceDeadline_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
