-- Additive staging for resumable, client-side Contact Vault key rotation.
ALTER TABLE "VaultKeyVersion" ADD COLUMN "keyVerifier" VARCHAR(128);

-- Existing active key versions inherit the verifier already held by SchoolVault.
UPDATE "VaultKeyVersion" AS key
SET "keyVerifier" = vault."keyVerifier"
FROM "SchoolVault" AS vault
WHERE key."schoolId" = vault."schoolId"
  AND key."category" = 'CONTACT'
  AND key."version" = vault."activeKeyVersion"
  AND key."keyVerifier" IS NULL;

CREATE TABLE "VaultKeyRotationRecord" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "keyVersionId" TEXT NOT NULL,
  "recordId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "category" "VaultCategory" NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "nonce" VARCHAR(32) NOT NULL,
  "algorithm" VARCHAR(40) NOT NULL DEFAULT 'AES-256-GCM',
  "formatVersion" INTEGER NOT NULL DEFAULT 1,
  "sourceKeyVersion" INTEGER NOT NULL,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VaultKeyRotationRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VaultKeyRotationRecord_schoolId_keyVersionId_recordId_key"
  ON "VaultKeyRotationRecord"("schoolId", "keyVersionId", "recordId");
CREATE INDEX "VaultKeyRotationRecord_schoolId_category_keyVersionId_idx"
  ON "VaultKeyRotationRecord"("schoolId", "category", "keyVersionId");
CREATE INDEX "VaultKeyRotationRecord_schoolId_sourceKeyVersion_idx"
  ON "VaultKeyRotationRecord"("schoolId", "sourceKeyVersion");

ALTER TABLE "VaultKeyRotationRecord" ADD CONSTRAINT "VaultKeyRotationRecord_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultKeyRotationRecord" ADD CONSTRAINT "VaultKeyRotationRecord_schoolId_keyVersionId_fkey"
  FOREIGN KEY ("schoolId", "keyVersionId") REFERENCES "VaultKeyVersion"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultKeyRotationRecord" ADD CONSTRAINT "VaultKeyRotationRecord_schoolId_recordId_fkey"
  FOREIGN KEY ("schoolId", "recordId") REFERENCES "EncryptedStudentData"("schoolId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
