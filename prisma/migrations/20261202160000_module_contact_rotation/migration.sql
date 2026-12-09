CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_id_key" ON "EncryptedModuleContact"("schoolId","id");
CREATE TABLE "ModuleContactRotation" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "keyVersionId" TEXT NOT NULL,
  "recordId" TEXT NOT NULL,
  "sourceKeyVersionId" TEXT NOT NULL,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "nonce" VARCHAR(32) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ModuleContactRotation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ModuleContactRotation_schoolId_keyVersionId_fkey" FOREIGN KEY ("schoolId","keyVersionId") REFERENCES "VaultKeyVersion"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ModuleContactRotation_schoolId_recordId_fkey" FOREIGN KEY ("schoolId","recordId") REFERENCES "EncryptedModuleContact"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ModuleContactRotation_schoolId_keyVersionId_recordId_key" ON "ModuleContactRotation"("schoolId","keyVersionId","recordId");
CREATE INDEX "ModuleContactRotation_schoolId_keyVersionId_idx" ON "ModuleContactRotation"("schoolId","keyVersionId");
