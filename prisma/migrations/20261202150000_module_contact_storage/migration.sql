-- Additive preview storage; exactly one source record per encrypted copy.
CREATE UNIQUE INDEX "Teacher_schoolId_id_key" ON "Teacher"("schoolId", "id");
CREATE UNIQUE INDEX "AdmissionApplication_schoolId_id_key" ON "AdmissionApplication"("schoolId", "id");
CREATE UNIQUE INDEX "AdmissionEnquiry_schoolId_id_key" ON "AdmissionEnquiry"("schoolId", "id");
CREATE TABLE "EncryptedModuleContact" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "keyVersionId" TEXT NOT NULL,
  "teacherId" TEXT,
  "admissionApplicationId" TEXT,
  "admissionEnquiryId" TEXT,
  "ciphertext" TEXT NOT NULL,
  "nonce" VARCHAR(32) NOT NULL,
  "formatVersion" INTEGER NOT NULL DEFAULT 1,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EncryptedModuleContact_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EncryptedModuleContact_one_source" CHECK (num_nonnulls("teacherId","admissionApplicationId","admissionEnquiryId") = 1),
  CONSTRAINT "EncryptedModuleContact_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EncryptedModuleContact_schoolId_keyVersionId_fkey" FOREIGN KEY ("schoolId","keyVersionId") REFERENCES "VaultKeyVersion"("schoolId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EncryptedModuleContact_schoolId_teacherId_fkey" FOREIGN KEY ("schoolId","teacherId") REFERENCES "Teacher"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EncryptedModuleContact_schoolId_admissionApplicationId_fkey" FOREIGN KEY ("schoolId","admissionApplicationId") REFERENCES "AdmissionApplication"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EncryptedModuleContact_schoolId_admissionEnquiryId_fkey" FOREIGN KEY ("schoolId","admissionEnquiryId") REFERENCES "AdmissionEnquiry"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_teacherId_key" ON "EncryptedModuleContact"("schoolId","teacherId");
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_admissionApplicationId_key" ON "EncryptedModuleContact"("schoolId","admissionApplicationId");
CREATE UNIQUE INDEX "EncryptedModuleContact_schoolId_admissionEnquiryId_key" ON "EncryptedModuleContact"("schoolId","admissionEnquiryId");
CREATE INDEX "EncryptedModuleContact_schoolId_keyVersionId_idx" ON "EncryptedModuleContact"("schoolId","keyVersionId");
