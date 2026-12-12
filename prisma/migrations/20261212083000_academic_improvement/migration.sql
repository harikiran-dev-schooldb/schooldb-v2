ALTER TABLE "StudentFollowUp"
  ADD COLUMN "improvementScheduleId" TEXT,
  ADD COLUMN "improvementTarget" INTEGER,
  ADD COLUMN "improvementStartedAt" TIMESTAMP(3),
  ADD CONSTRAINT "StudentFollowUp_improvementTarget_check" CHECK ("improvementTarget" IS NULL OR "improvementTarget" BETWEEN 1 AND 100),
  ADD CONSTRAINT "StudentFollowUp_improvementScheduleId_fkey" FOREIGN KEY ("improvementScheduleId") REFERENCES "ExamSchedule"(id) ON DELETE SET NULL ON UPDATE CASCADE;
