CREATE TABLE "BusinessRenewalAlert" (
 "id" TEXT PRIMARY KEY, "subscriptionId" TEXT NOT NULL, "termEnd" TIMESTAMP(3) NOT NULL,
 "threshold" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "acknowledgedAt" TIMESTAMP(3),
 CONSTRAINT "BusinessRenewalAlert_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "BusinessSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BusinessRenewalAlert_subscriptionId_termEnd_threshold_key" ON "BusinessRenewalAlert"("subscriptionId","termEnd","threshold");
CREATE INDEX "BusinessRenewalAlert_acknowledgedAt_createdAt_idx" ON "BusinessRenewalAlert"("acknowledgedAt","createdAt");
