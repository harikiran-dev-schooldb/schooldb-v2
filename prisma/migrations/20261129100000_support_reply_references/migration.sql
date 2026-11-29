ALTER TABLE "SupportTicketMessage" ADD COLUMN "replyToId" TEXT;
ALTER TABLE "SupportTicketMessage" ADD CONSTRAINT "SupportTicketMessage_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "SupportTicketMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "SupportTicketMessage_replyToId_idx" ON "SupportTicketMessage"("replyToId");
