ALTER TABLE "SupportTicket" ADD COLUMN "responseEscalatedAt" TIMESTAMP(3), ADD COLUMN "resolutionEscalatedAt" TIMESTAMP(3);
CREATE TABLE "SupportReplyTemplate" (
  "schoolId" TEXT NOT NULL,
  "body" VARCHAR(2000) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportReplyTemplate_pkey" PRIMARY KEY ("schoolId")
);
ALTER TABLE "SupportReplyTemplate" ADD CONSTRAINT "SupportReplyTemplate_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
