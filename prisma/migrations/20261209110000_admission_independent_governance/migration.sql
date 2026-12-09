CREATE TABLE "GovernancePolicy" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "checkerUserId" TEXT,
  "dueHours" INTEGER NOT NULL DEFAULT 24,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GovernancePolicy_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GovernancePolicy_dueHours_check" CHECK ("dueHours" BETWEEN 1 AND 168),
  CONSTRAINT "GovernancePolicy_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GovernancePolicy_schoolId_kind_key" ON "GovernancePolicy"("schoolId", "kind");

CREATE TABLE "GovernanceRequest" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "entityLabel" TEXT NOT NULL,
  "entityRevision" TIMESTAMP(3) NOT NULL,
  "makerUserId" TEXT NOT NULL,
  "makerName" TEXT NOT NULL,
  "checkerUserId" TEXT,
  "requestNote" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "pendingKey" TEXT,
  "decisionUserId" TEXT,
  "decisionName" TEXT,
  "decisionNote" TEXT,
  "decidedAt" TIMESTAMP(3),
  "dueAt" TIMESTAMP(3) NOT NULL,
  "escalatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GovernanceRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GovernanceRequest_status_check" CHECK ("status" IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  CONSTRAINT "GovernanceRequest_pending_check" CHECK (("status" = 'PENDING' AND "pendingKey" IS NOT NULL) OR ("status" <> 'PENDING' AND "pendingKey" IS NULL)),
  CONSTRAINT "GovernanceRequest_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GovernanceRequest_schoolId_pendingKey_key" ON "GovernanceRequest"("schoolId", "pendingKey");
CREATE INDEX "GovernanceRequest_schoolId_status_dueAt_idx" ON "GovernanceRequest"("schoolId", "status", "dueAt");
CREATE INDEX "GovernanceRequest_status_dueAt_idx" ON "GovernanceRequest"("status", "dueAt");
CREATE INDEX "GovernanceRequest_schoolId_makerUserId_createdAt_idx" ON "GovernanceRequest"("schoolId", "makerUserId", "createdAt");

ALTER TABLE "GovernanceRequest" ADD CONSTRAINT "GovernanceRequest_independent_decision_check"
 CHECK (status <> 'APPROVED' OR ("decisionUserId" IS NOT NULL AND "decisionUserId" <> "makerUserId" AND "decidedAt" IS NOT NULL));
