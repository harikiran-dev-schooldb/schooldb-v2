CREATE TYPE "AutomationTriggerType" AS ENUM ('ATTENDANCE_ABSENT', 'FEE_OVERDUE', 'ADMISSION_INCOMPLETE', 'LEAVE_REQUEST_PENDING', 'EXAM_RESULTS_PUBLISHED');
CREATE TYPE "AutomationRunStatus" AS ENUM ('RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED');
CREATE TYPE "AutomationActionStatus" AS ENUM ('PENDING_APPROVAL', 'QUEUED', 'DELIVERED', 'SKIPPED', 'FAILED');
CREATE TYPE "ParentTeacherThreadStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "AutomationRule" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "trigger" "AutomationTriggerType" NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
  "channels" TEXT[] NOT NULL DEFAULT ARRAY['IN_APP', 'PUSH']::TEXT[],
  "scheduleHour" INTEGER NOT NULL DEFAULT 8,
  "quietHoursStart" INTEGER NOT NULL DEFAULT 20,
  "quietHoursEnd" INTEGER NOT NULL DEFAULT 7,
  "maxRetries" INTEGER NOT NULL DEFAULT 3,
  "templateTitle" VARCHAR(180) NOT NULL,
  "templateBody" VARCHAR(2000) NOT NULL,
  "lastEvaluatedAt" TIMESTAMP(3),
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AutomationRule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AutomationRun" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "status" "AutomationRunStatus" NOT NULL DEFAULT 'RUNNING',
  "candidateCount" INTEGER NOT NULL DEFAULT 0,
  "deliveredCount" INTEGER NOT NULL DEFAULT 0,
  "skippedCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "error" VARCHAR(1000),
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "AutomationRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AutomationAction" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "recipientUserId" TEXT,
  "studentId" TEXT,
  "sourceEntityId" VARCHAR(120) NOT NULL,
  "channel" VARCHAR(24) NOT NULL,
  "status" "AutomationActionStatus" NOT NULL DEFAULT 'QUEUED',
  "dedupeKey" VARCHAR(240) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMP(3),
  "error" VARCHAR(1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AutomationAction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ParentTeacherThread" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "parentUserId" TEXT NOT NULL,
  "teacherUserId" TEXT NOT NULL,
  "subject" VARCHAR(180) NOT NULL,
  "status" "ParentTeacherThreadStatus" NOT NULL DEFAULT 'OPEN',
  "parentLastReadAt" TIMESTAMP(3),
  "teacherLastReadAt" TIMESTAMP(3),
  "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParentTeacherThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ParentTeacherMessage" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "threadId" TEXT NOT NULL,
  "senderUserId" TEXT NOT NULL,
  "body" VARCHAR(4000) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParentTeacherMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AutomationAction_dedupeKey_key" ON "AutomationAction"("dedupeKey");
CREATE INDEX "AutomationRule_schoolId_enabled_trigger_idx" ON "AutomationRule"("schoolId", "enabled", "trigger");
CREATE INDEX "AutomationRule_enabled_scheduleHour_lastEvaluatedAt_idx" ON "AutomationRule"("enabled", "scheduleHour", "lastEvaluatedAt");
CREATE INDEX "AutomationRun_schoolId_startedAt_idx" ON "AutomationRun"("schoolId", "startedAt" DESC);
CREATE INDEX "AutomationRun_ruleId_startedAt_idx" ON "AutomationRun"("ruleId", "startedAt" DESC);
CREATE INDEX "AutomationAction_status_nextAttemptAt_idx" ON "AutomationAction"("status", "nextAttemptAt");
CREATE INDEX "AutomationAction_schoolId_createdAt_idx" ON "AutomationAction"("schoolId", "createdAt" DESC);
CREATE INDEX "AutomationAction_recipientUserId_createdAt_idx" ON "AutomationAction"("recipientUserId", "createdAt" DESC);
CREATE INDEX "ParentTeacherThread_schoolId_parentUserId_lastMessageAt_idx" ON "ParentTeacherThread"("schoolId", "parentUserId", "lastMessageAt" DESC);
CREATE INDEX "ParentTeacherThread_schoolId_teacherUserId_lastMessageAt_idx" ON "ParentTeacherThread"("schoolId", "teacherUserId", "lastMessageAt" DESC);
CREATE INDEX "ParentTeacherThread_schoolId_studentId_status_idx" ON "ParentTeacherThread"("schoolId", "studentId", "status");
CREATE INDEX "ParentTeacherMessage_threadId_createdAt_idx" ON "ParentTeacherMessage"("threadId", "createdAt");
CREATE INDEX "ParentTeacherMessage_schoolId_senderUserId_createdAt_idx" ON "ParentTeacherMessage"("schoolId", "senderUserId", "createdAt" DESC);

ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationRun" ADD CONSTRAINT "AutomationRun_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationRun" ADD CONSTRAINT "AutomationRun_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AutomationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherThread" ADD CONSTRAINT "ParentTeacherThread_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherThread" ADD CONSTRAINT "ParentTeacherThread_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherThread" ADD CONSTRAINT "ParentTeacherThread_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherThread" ADD CONSTRAINT "ParentTeacherThread_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherMessage" ADD CONSTRAINT "ParentTeacherMessage_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherMessage" ADD CONSTRAINT "ParentTeacherMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "ParentTeacherThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentTeacherMessage" ADD CONSTRAINT "ParentTeacherMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
