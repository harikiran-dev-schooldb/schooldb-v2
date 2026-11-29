ALTER TABLE "Membership" ADD COLUMN "loginEmail" TEXT,
ADD COLUMN "loginEmailManaged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "loginEmailVerifiedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Membership_schoolId_loginEmail_key" ON "Membership"("schoolId","loginEmail");
