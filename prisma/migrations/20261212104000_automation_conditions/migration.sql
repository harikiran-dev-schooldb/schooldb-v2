-- Defaults preserve existing rules' eligibility.
ALTER TABLE "AutomationRule" ADD COLUMN "minimumOverdueDays" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "minimumCandidates" INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT "AutomationRule_minimumOverdueDays_check" CHECK ("minimumOverdueDays" BETWEEN 1 AND 365),
  ADD CONSTRAINT "AutomationRule_minimumCandidates_check" CHECK ("minimumCandidates" BETWEEN 1 AND 1000);
