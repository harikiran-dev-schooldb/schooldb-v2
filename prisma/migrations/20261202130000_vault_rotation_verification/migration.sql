-- Unverified staged rows must be reviewed before activation.
ALTER TABLE "VaultKeyRotationRecord" ADD COLUMN "verifiedAt" TIMESTAMP(3);
