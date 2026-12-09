CREATE TYPE "VaultStatus" AS ENUM ('PENDING_RECOVERY', 'ACTIVE', 'LOCKED');
CREATE TYPE "VaultCategory" AS ENUM ('CONTACT', 'IDENTITY', 'MEDICAL', 'FAMILY', 'DOCUMENT');
CREATE TYPE "VaultKeyStatus" AS ENUM ('PENDING', 'ACTIVE', 'RETIRED', 'COMPROMISED');
CREATE TYPE "VaultDeviceStatus" AS ENUM ('PENDING', 'APPROVED', 'REVOKED');

CREATE TABLE "SchoolVault" (
  "schoolId" TEXT NOT NULL,
  "status" "VaultStatus" NOT NULL DEFAULT 'PENDING_RECOVERY',
  "algorithm" VARCHAR(40) NOT NULL DEFAULT 'AES-256-GCM',
  "formatVersion" INTEGER NOT NULL DEFAULT 1,
  "activeKeyVersion" INTEGER NOT NULL DEFAULT 1,
  "keyVerifier" VARCHAR(128) NOT NULL,
  "activatedAt" TIMESTAMP(3),
  "recoveryVerifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SchoolVault_pkey" PRIMARY KEY ("schoolId")
);

CREATE TABLE "VaultKeyVersion" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "category" "VaultCategory" NOT NULL,
  "version" INTEGER NOT NULL, "status" "VaultKeyStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "activatedAt" TIMESTAMP(3), "retiredAt" TIMESTAMP(3),
  CONSTRAINT "VaultKeyVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaultDevice" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "name" VARCHAR(120) NOT NULL, "platform" VARCHAR(40) NOT NULL, "publicKeyJwk" JSONB NOT NULL,
  "publicKeyFingerprint" VARCHAR(64) NOT NULL, "status" "VaultDeviceStatus" NOT NULL DEFAULT 'PENDING',
  "approvedByUserId" TEXT, "approvedAt" TIMESTAMP(3), "revokedAt" TIMESTAMP(3), "lastActiveAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VaultDevice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaultDeviceKeyEnvelope" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "deviceId" TEXT NOT NULL, "keyVersionId" TEXT NOT NULL,
  "wrappedKey" TEXT NOT NULL, "wrappingAlgorithm" VARCHAR(40) NOT NULL DEFAULT 'RSA-OAEP-256',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VaultDeviceKeyEnvelope_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaultRecoveryEnvelope" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "keyVersionId" TEXT NOT NULL, "label" VARCHAR(120) NOT NULL,
  "ciphertext" TEXT NOT NULL, "nonce" VARCHAR(32) NOT NULL, "salt" VARCHAR(64) NOT NULL,
  "kdf" VARCHAR(40) NOT NULL DEFAULT 'PBKDF2-SHA-256', "iterations" INTEGER NOT NULL DEFAULT 310000,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "verifiedAt" TIMESTAMP(3),
  CONSTRAINT "VaultRecoveryEnvelope_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EncryptedStudentData" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "studentId" TEXT NOT NULL, "category" "VaultCategory" NOT NULL,
  "ciphertext" TEXT NOT NULL, "nonce" VARCHAR(32) NOT NULL, "algorithm" VARCHAR(40) NOT NULL DEFAULT 'AES-256-GCM',
  "formatVersion" INTEGER NOT NULL DEFAULT 1, "keyVersion" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EncryptedStudentData_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VaultKeyVersion_schoolId_category_version_key" ON "VaultKeyVersion"("schoolId","category","version");
CREATE UNIQUE INDEX "VaultKeyVersion_schoolId_id_key" ON "VaultKeyVersion"("schoolId","id");
CREATE INDEX "VaultKeyVersion_schoolId_status_idx" ON "VaultKeyVersion"("schoolId","status");
CREATE UNIQUE INDEX "VaultDevice_schoolId_id_key" ON "VaultDevice"("schoolId","id");
CREATE UNIQUE INDEX "VaultDevice_schoolId_publicKeyFingerprint_key" ON "VaultDevice"("schoolId","publicKeyFingerprint");
CREATE INDEX "VaultDevice_schoolId_userId_status_idx" ON "VaultDevice"("schoolId","userId","status");
CREATE UNIQUE INDEX "VaultDeviceKeyEnvelope_schoolId_deviceId_keyVersionId_key" ON "VaultDeviceKeyEnvelope"("schoolId","deviceId","keyVersionId");
CREATE INDEX "VaultDeviceKeyEnvelope_schoolId_keyVersionId_idx" ON "VaultDeviceKeyEnvelope"("schoolId","keyVersionId");
CREATE UNIQUE INDEX "VaultRecoveryEnvelope_schoolId_label_keyVersionId_key" ON "VaultRecoveryEnvelope"("schoolId","label","keyVersionId");
CREATE INDEX "VaultRecoveryEnvelope_schoolId_verifiedAt_idx" ON "VaultRecoveryEnvelope"("schoolId","verifiedAt");
CREATE UNIQUE INDEX "EncryptedStudentData_schoolId_studentId_category_key" ON "EncryptedStudentData"("schoolId","studentId","category");
CREATE UNIQUE INDEX "EncryptedStudentData_schoolId_id_key" ON "EncryptedStudentData"("schoolId","id");
CREATE INDEX "EncryptedStudentData_schoolId_category_keyVersion_idx" ON "EncryptedStudentData"("schoolId","category","keyVersion");

ALTER TABLE "SchoolVault" ADD CONSTRAINT "SchoolVault_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultKeyVersion" ADD CONSTRAINT "VaultKeyVersion_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultDevice" ADD CONSTRAINT "VaultDevice_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultDevice" ADD CONSTRAINT "VaultDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultDevice" ADD CONSTRAINT "VaultDevice_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VaultDeviceKeyEnvelope" ADD CONSTRAINT "VaultDeviceKeyEnvelope_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultDeviceKeyEnvelope" ADD CONSTRAINT "VaultDeviceKeyEnvelope_schoolId_deviceId_fkey" FOREIGN KEY ("schoolId","deviceId") REFERENCES "VaultDevice"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultDeviceKeyEnvelope" ADD CONSTRAINT "VaultDeviceKeyEnvelope_schoolId_keyVersionId_fkey" FOREIGN KEY ("schoolId","keyVersionId") REFERENCES "VaultKeyVersion"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultRecoveryEnvelope" ADD CONSTRAINT "VaultRecoveryEnvelope_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaultRecoveryEnvelope" ADD CONSTRAINT "VaultRecoveryEnvelope_schoolId_keyVersionId_fkey" FOREIGN KEY ("schoolId","keyVersionId") REFERENCES "VaultKeyVersion"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EncryptedStudentData" ADD CONSTRAINT "EncryptedStudentData_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EncryptedStudentData" ADD CONSTRAINT "EncryptedStudentData_schoolId_studentId_fkey" FOREIGN KEY ("schoolId","studentId") REFERENCES "Student"("schoolId","id") ON DELETE CASCADE ON UPDATE CASCADE;
