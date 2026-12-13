CREATE TABLE "GoogleAccountSwitchGrant" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionHash" VARCHAR(64) NOT NULL,
    "emailHash" VARCHAR(64) NOT NULL,
    "nonceHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GoogleAccountSwitchGrant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GoogleAccountSwitchGrant_nonceHash_key" ON "GoogleAccountSwitchGrant"("nonceHash");
CREATE UNIQUE INDEX "GoogleAccountSwitchGrant_schoolId_sessionHash_key" ON "GoogleAccountSwitchGrant"("schoolId", "sessionHash");
CREATE INDEX "GoogleAccountSwitchGrant_schoolId_userId_idx" ON "GoogleAccountSwitchGrant"("schoolId", "userId");
CREATE INDEX "GoogleAccountSwitchGrant_expiresAt_idx" ON "GoogleAccountSwitchGrant"("expiresAt");
ALTER TABLE "GoogleAccountSwitchGrant" ADD CONSTRAINT "GoogleAccountSwitchGrant_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoogleAccountSwitchGrant" ADD CONSTRAINT "GoogleAccountSwitchGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
