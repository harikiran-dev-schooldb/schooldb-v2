ALTER TABLE "Membership" ADD COLUMN "loginEmail" TEXT,
ADD COLUMN "loginEmailManaged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "loginEmailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "loginEmailCodeHash" TEXT,
ADD COLUMN "loginEmailCodeExpiresAt" TIMESTAMP(3),
ADD COLUMN "loginEmailCodeAttempts" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "Membership_schoolId_loginEmail_key" ON "Membership"("schoolId","loginEmail");
