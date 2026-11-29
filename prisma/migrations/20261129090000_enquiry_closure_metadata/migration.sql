ALTER TABLE "AdmissionEnquiry"
  ADD COLUMN "closeReason" TEXT,
  ADD COLUMN "closeRemarks" TEXT,
  ADD COLUMN "closedAt" TIMESTAMP(3),
  ADD COLUMN "closedByUserId" TEXT,
  ADD COLUMN "closedByName" TEXT;

-- Preserve all enquiry and task records. Stop pending work on already closed enquiries.
-- Historical closure dates, staff and reasons remain unknown (NULL).
UPDATE "AdmissionContactTask" AS t
SET "completedAt" = CURRENT_TIMESTAMP,
    "outcome" = 'CANCELLED_ENQUIRY_CLOSED',
    "completionNote" = 'Automatically cancelled during closure workflow upgrade: enquiry was already closed.'
FROM "AdmissionEnquiry" AS e
WHERE t."enquiryId" = e."id" AND t."schoolId" = e."schoolId"
  AND e."state" = 'CLOSED' AND t."completedAt" IS NULL;
