-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('CASHFREE', 'EASEBUZZ');

-- AlterTable
ALTER TABLE "CashfreePaymentOrder" ADD COLUMN "gateway" "PaymentGateway" NOT NULL DEFAULT 'CASHFREE';
