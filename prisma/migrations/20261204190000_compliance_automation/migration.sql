CREATE TABLE "SchoolComplianceAutomationSetting" (
    "schoolId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "lastAttemptAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchoolComplianceAutomationSetting_pkey" PRIMARY KEY ("schoolId")
);
CREATE INDEX "SchoolComplianceAutomationSetting_enabled_lastAttemptAt_idx" ON "SchoolComplianceAutomationSetting"("enabled", "lastAttemptAt");
ALTER TABLE "SchoolComplianceAutomationSetting" ADD CONSTRAINT "SchoolComplianceAutomationSetting_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
