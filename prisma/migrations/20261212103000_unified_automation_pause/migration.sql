-- Keep existing school and rule states intact. A school can explicitly pause automation.
ALTER TABLE "School" ADD COLUMN "automationPaused" BOOLEAN NOT NULL DEFAULT false;
