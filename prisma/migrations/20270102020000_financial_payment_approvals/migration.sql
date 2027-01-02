-- Existing refunds remain reconcilable with a NULL approval reference.
CREATE UNIQUE INDEX "GovernanceRequest_schoolId_id_key" ON "GovernanceRequest"("schoolId", "id");
ALTER TABLE "CashfreeRefund" ADD COLUMN "approvalRequestId" TEXT,
  ADD COLUMN "dispatchToken" TEXT, ADD COLUMN "dispatchLeaseUntil" TIMESTAMP(3);
CREATE UNIQUE INDEX "CashfreeRefund_approvalRequestId_key" ON "CashfreeRefund"("approvalRequestId");
ALTER TABLE "CashfreeRefund" ADD CONSTRAINT "CashfreeRefund_schoolId_approvalRequestId_fkey"
  FOREIGN KEY ("schoolId", "approvalRequestId") REFERENCES "GovernanceRequest"("schoolId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
