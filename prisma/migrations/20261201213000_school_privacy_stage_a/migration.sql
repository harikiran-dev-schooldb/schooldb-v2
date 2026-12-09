-- Stage A is additive and preserves the existing authentication behavior.
-- Existing schools without a SchoolPrivacyPolicy row continue to use STANDARD
-- mode with mobile OTP enabled through application-level defaults.
CREATE TYPE "SchoolPrivacyMode" AS ENUM ('STANDARD', 'SCHOOL_ENCRYPTED', 'NO_COLLECTION');
CREATE TYPE "PrivacyMigrationStatus" AS ENUM ('NOT_STARTED', 'READY', 'IN_PROGRESS', 'VERIFIED', 'BLOCKED');
CREATE TYPE "AuthenticationMethod" AS ENUM ('MOBILE_OTP', 'EMAIL_OTP', 'GOOGLE');
CREATE TYPE "ParentRegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

ALTER TABLE "OtpChallenge" ADD COLUMN "method" "AuthenticationMethod" NOT NULL DEFAULT 'MOBILE_OTP';

CREATE TABLE "SchoolPrivacyPolicy" (
    "schoolId" TEXT NOT NULL,
    "mode" "SchoolPrivacyMode" NOT NULL DEFAULT 'STANDARD',
    "googleSignInEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailOtpEnabled" BOOLEAN NOT NULL DEFAULT true,
    "mobileOtpEnabled" BOOLEAN NOT NULL DEFAULT true,
    "parentSelfRegistrationEnabled" BOOLEAN NOT NULL DEFAULT false,
    "accountMigrationStatus" "PrivacyMigrationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "contactMigrationStatus" "PrivacyMigrationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchoolPrivacyPolicy_pkey" PRIMARY KEY ("schoolId")
);

CREATE TABLE "AuthenticationEvent" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" "AuthenticationMethod" NOT NULL,
    "authenticatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthenticationEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ParentRegistrationInvitation" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ParentRegistrationInvitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ParentRegistrationRequest" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "invitationId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "relationship" VARCHAR(80),
    "status" "ParentRegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedByUserId" TEXT,
    "reviewNote" VARCHAR(500),
    CONSTRAINT "ParentRegistrationRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Student_schoolId_id_key" ON "Student"("schoolId", "id");
CREATE INDEX "AuthenticationEvent_schoolId_userId_expiresAt_idx" ON "AuthenticationEvent"("schoolId", "userId", "expiresAt" DESC);
CREATE INDEX "AuthenticationEvent_expiresAt_idx" ON "AuthenticationEvent"("expiresAt");
CREATE UNIQUE INDEX "ParentRegistrationInvitation_tokenHash_key" ON "ParentRegistrationInvitation"("tokenHash");
CREATE UNIQUE INDEX "ParentRegistrationInvitation_schoolId_id_key" ON "ParentRegistrationInvitation"("schoolId", "id");
CREATE INDEX "ParentRegistrationInvitation_schoolId_studentId_expiresAt_idx" ON "ParentRegistrationInvitation"("schoolId", "studentId", "expiresAt");
CREATE INDEX "ParentRegistrationInvitation_schoolId_revokedAt_usedAt_expiresAt_idx" ON "ParentRegistrationInvitation"("schoolId", "revokedAt", "usedAt", "expiresAt");
CREATE UNIQUE INDEX "ParentRegistrationRequest_invitationId_key" ON "ParentRegistrationRequest"("invitationId");
CREATE INDEX "ParentRegistrationRequest_schoolId_status_requestedAt_idx" ON "ParentRegistrationRequest"("schoolId", "status", "requestedAt");
CREATE INDEX "ParentRegistrationRequest_schoolId_parentUserId_status_idx" ON "ParentRegistrationRequest"("schoolId", "parentUserId", "status");
CREATE INDEX "ParentRegistrationRequest_schoolId_studentId_status_idx" ON "ParentRegistrationRequest"("schoolId", "studentId", "status");

ALTER TABLE "SchoolPrivacyPolicy" ADD CONSTRAINT "SchoolPrivacyPolicy_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuthenticationEvent" ADD CONSTRAINT "AuthenticationEvent_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuthenticationEvent" ADD CONSTRAINT "AuthenticationEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationInvitation" ADD CONSTRAINT "ParentRegistrationInvitation_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationInvitation" ADD CONSTRAINT "ParentRegistrationInvitation_schoolId_studentId_fkey" FOREIGN KEY ("schoolId", "studentId") REFERENCES "Student"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationInvitation" ADD CONSTRAINT "ParentRegistrationInvitation_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationRequest" ADD CONSTRAINT "ParentRegistrationRequest_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationRequest" ADD CONSTRAINT "ParentRegistrationRequest_schoolId_invitationId_fkey" FOREIGN KEY ("schoolId", "invitationId") REFERENCES "ParentRegistrationInvitation"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationRequest" ADD CONSTRAINT "ParentRegistrationRequest_schoolId_studentId_fkey" FOREIGN KEY ("schoolId", "studentId") REFERENCES "Student"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationRequest" ADD CONSTRAINT "ParentRegistrationRequest_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentRegistrationRequest" ADD CONSTRAINT "ParentRegistrationRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
