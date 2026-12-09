CREATE TABLE "AccountProvisionJob" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "subjectId" TEXT NOT NULL,
  "requestedByUserId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMP(3),
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AccountProvisionJob_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccountProvisionJob_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AccountProvisionJob_schoolId_kind_subjectId_key" ON "AccountProvisionJob"("schoolId","kind","subjectId");
CREATE INDEX "AccountProvisionJob_status_nextAttemptAt_idx" ON "AccountProvisionJob"("status","nextAttemptAt");
CREATE INDEX "AccountProvisionJob_schoolId_status_updatedAt_idx" ON "AccountProvisionJob"("schoolId","status","updatedAt");
