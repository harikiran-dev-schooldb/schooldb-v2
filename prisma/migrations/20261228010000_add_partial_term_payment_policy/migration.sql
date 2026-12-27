-- AlterTable
ALTER TABLE "School"
  ADD COLUMN "allowPartialTermPayments" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "CashfreePaymentOrder"
  ADD COLUMN "remarks" VARCHAR(500);
