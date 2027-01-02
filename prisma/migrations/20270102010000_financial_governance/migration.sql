-- Additive; existing admissions/attendance policies retain their behavior.
ALTER TABLE "GovernancePolicy" ADD COLUMN "threshold" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "GovernancePolicy" ADD CONSTRAINT "GovernancePolicy_threshold_nonnegative" CHECK ("threshold" >= 0);
ALTER TABLE "GovernanceRequest" ADD COLUMN "financialPayload" JSONB;
