CREATE TYPE "AlumniEngagementStatus" AS ENUM (
  'UNCONTACTED',
  'CONTACTED',
  'ENGAGED',
  'MENTOR',
  'DONOR',
  'DO_NOT_CONTACT'
);

CREATE TABLE "AlumniProfile" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "graduationYear" INTEGER NOT NULL,
  "graduationClass" TEXT,
  "currentCity" TEXT,
  "higherEducation" TEXT,
  "occupation" TEXT,
  "organization" TEXT,
  "linkedinUrl" TEXT,
  "contactConsent" BOOLEAN NOT NULL DEFAULT false,
  "engagementStatus" "AlumniEngagementStatus" NOT NULL DEFAULT 'UNCONTACTED',
  "lastContactedAt" TIMESTAMP(3),
  "notes" TEXT,
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AlumniProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AlumniProfile_studentId_key" ON "AlumniProfile"("studentId");
CREATE UNIQUE INDEX "AlumniProfile_schoolId_studentId_key" ON "AlumniProfile"("schoolId", "studentId");
CREATE INDEX "AlumniProfile_schoolId_graduationYear_idx" ON "AlumniProfile"("schoolId", "graduationYear");
CREATE INDEX "AlumniProfile_schoolId_engagementStatus_idx" ON "AlumniProfile"("schoolId", "engagementStatus");
CREATE INDEX "AlumniProfile_schoolId_contactConsent_idx" ON "AlumniProfile"("schoolId", "contactConsent");

ALTER TABLE "AlumniProfile"
  ADD CONSTRAINT "AlumniProfile_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "AlumniProfile_studentId_fkey"
  FOREIGN KEY ("schoolId", "studentId") REFERENCES "Student"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "AlumniProfile_updatedByUserId_fkey"
  FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
