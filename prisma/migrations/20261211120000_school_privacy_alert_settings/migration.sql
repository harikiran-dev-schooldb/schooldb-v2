CREATE TABLE "SchoolPrivacyAlertSetting" (
  "schoolId" TEXT NOT NULL,
  "revealThresholdPerHour" INTEGER NOT NULL DEFAULT 30,
  "deniedThresholdPerHour" INTEGER NOT NULL DEFAULT 5,
  "notificationEnabled" BOOLEAN NOT NULL DEFAULT true,
  "escalationMembershipId" TEXT,
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SchoolPrivacyAlertSetting_pkey" PRIMARY KEY ("schoolId"),
  CONSTRAINT "SchoolPrivacyAlertSetting_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SchoolPrivacyAlertSetting_reveal_threshold_check" CHECK ("revealThresholdPerHour" BETWEEN 1 AND 1000),
  CONSTRAINT "SchoolPrivacyAlertSetting_denied_threshold_check" CHECK ("deniedThresholdPerHour" BETWEEN 1 AND 1000)
);
