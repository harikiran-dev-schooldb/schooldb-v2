-- AlterTable
ALTER TABLE "School"
  ADD COLUMN "cashfreeEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "easebuzzEnabled" BOOLEAN NOT NULL DEFAULT true;
