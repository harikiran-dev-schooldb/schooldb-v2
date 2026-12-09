CREATE TABLE "BusinessLead" (
 "id" TEXT PRIMARY KEY, "schoolName" TEXT NOT NULL, "contactName" TEXT NOT NULL, "email" TEXT NOT NULL, "phone" TEXT NOT NULL,
 "studentRange" TEXT NOT NULL, "modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "status" TEXT NOT NULL DEFAULT 'NEW',
 "notes" TEXT NOT NULL DEFAULT '', "followUpAt" TIMESTAMP(3), "consentAt" TIMESTAMP(3) NOT NULL, "fingerprint" TEXT NOT NULL UNIQUE,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "BusinessLead_status_followUpAt_idx" ON "BusinessLead"("status","followUpAt");
CREATE TABLE "BusinessSubscription" (
 "id" TEXT PRIMARY KEY, "schoolId" TEXT UNIQUE, "schoolName" TEXT NOT NULL, "modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "status" TEXT NOT NULL DEFAULT 'TRIAL', "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL, "annualPaise" INTEGER NOT NULL DEFAULT 0,
 "onboardingSteps" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessSubscription_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "BusinessSubscription_status_endsAt_idx" ON "BusinessSubscription"("status","endsAt");
CREATE TABLE "BusinessDocument" (
 "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL UNIQUE, "kind" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT', "customer" TEXT NOT NULL,
 "contactEmail" TEXT NOT NULL, "description" TEXT NOT NULL, "modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "subtotalPaise" INTEGER NOT NULL,
 "taxPaise" INTEGER NOT NULL, "totalPaise" INTEGER NOT NULL, "dueAt" TIMESTAMP(3) NOT NULL, "sourceQuoteId" TEXT UNIQUE,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessDocument_amount_check" CHECK ("subtotalPaise" >= 0 AND "taxPaise" >= 0 AND "totalPaise" = "subtotalPaise" + "taxPaise")
);
CREATE INDEX "BusinessDocument_kind_status_dueAt_idx" ON "BusinessDocument"("kind","status","dueAt");
CREATE TABLE "BusinessEvent" (
 "id" TEXT PRIMARY KEY, "actorId" TEXT NOT NULL, "action" TEXT NOT NULL, "entityId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "BusinessEvent_createdAt_idx" ON "BusinessEvent"("createdAt");
