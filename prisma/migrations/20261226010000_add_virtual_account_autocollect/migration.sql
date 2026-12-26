-- AlterTable
ALTER TABLE "School" ADD COLUMN "virtualAccountEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "virtualAccountPrefix" VARCHAR(16),
ADD COLUMN "virtualAccountIfsc" VARCHAR(20),
ADD COLUMN "virtualAccountBankName" VARCHAR(80),
ADD COLUMN "virtualUpiSuffix" VARCHAR(60);

-- CreateTable
CREATE TABLE "StudentVirtualAccount" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "accountNumber" VARCHAR(34) NOT NULL,
    "ifscCode" VARCHAR(20) NOT NULL,
    "bankName" VARCHAR(80) NOT NULL,
    "virtualUpiId" VARCHAR(120),
    "provider" VARCHAR(32) NOT NULL DEFAULT 'BANK_ECOLLECT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentVirtualAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VirtualAccountTransaction" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "virtualAccountId" TEXT NOT NULL,
    "utr" VARCHAR(80) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paymentMode" VARCHAR(24) NOT NULL DEFAULT 'UPI',
    "payerName" VARCHAR(120),
    "payerVpa" VARCHAR(120),
    "status" VARCHAR(24) NOT NULL DEFAULT 'RECONCILED',
    "feePaymentId" TEXT,
    "rawPayload" JSONB,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VirtualAccountTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentVirtualAccount_studentId_key" ON "StudentVirtualAccount"("studentId");
CREATE UNIQUE INDEX "StudentVirtualAccount_schoolId_accountNumber_key" ON "StudentVirtualAccount"("schoolId", "accountNumber");
CREATE INDEX "StudentVirtualAccount_schoolId_virtualUpiId_idx" ON "StudentVirtualAccount"("schoolId", "virtualUpiId");
CREATE UNIQUE INDEX "VirtualAccountTransaction_feePaymentId_key" ON "VirtualAccountTransaction"("feePaymentId");
CREATE UNIQUE INDEX "VirtualAccountTransaction_schoolId_utr_key" ON "VirtualAccountTransaction"("schoolId", "utr");
CREATE INDEX "VirtualAccountTransaction_schoolId_receivedAt_idx" ON "VirtualAccountTransaction"("schoolId", "receivedAt" DESC);

-- AddForeignKey
ALTER TABLE "StudentVirtualAccount" ADD CONSTRAINT "StudentVirtualAccount_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentVirtualAccount" ADD CONSTRAINT "StudentVirtualAccount_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VirtualAccountTransaction" ADD CONSTRAINT "VirtualAccountTransaction_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VirtualAccountTransaction" ADD CONSTRAINT "VirtualAccountTransaction_virtualAccountId_fkey" FOREIGN KEY ("virtualAccountId") REFERENCES "StudentVirtualAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VirtualAccountTransaction" ADD CONSTRAINT "VirtualAccountTransaction_feePaymentId_fkey" FOREIGN KEY ("feePaymentId") REFERENCES "FeePayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
