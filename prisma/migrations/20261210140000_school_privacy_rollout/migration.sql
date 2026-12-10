CREATE TYPE "SchoolPrivacyRolloutState" AS ENUM (
  'STANDARD_MODE', 'PRIVACY_PREPARATION', 'SYNTHETIC_TESTING',
  'MIGRATION_VERIFICATION', 'RESTRICTED_PILOT', 'PRODUCTION_READINESS',
  'APPROVED_PRIVACY_ACTIVATION', 'EMERGENCY_PROTECTION_HOLD'
);

CREATE TABLE "SchoolPrivacyRollout" (
  "schoolId" TEXT NOT NULL PRIMARY KEY,
  "state" "SchoolPrivacyRolloutState" NOT NULL DEFAULT 'STANDARD_MODE',
  "version" INTEGER NOT NULL DEFAULT 1,
  "productionEnabled" BOOLEAN NOT NULL DEFAULT false,
  "lastReason" VARCHAR(1000),
  "authorizedByUserId" TEXT,
  "authorizedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SchoolPrivacyRollout_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "privacy_rollout_version" CHECK ("version" > 0),
  CONSTRAINT "privacy_rollout_activation_shape" CHECK (
    ("productionEnabled" = false) OR
    ("state" = 'APPROVED_PRIVACY_ACTIVATION' AND "authorizedByUserId" IS NOT NULL AND "authorizedAt" IS NOT NULL)
  )
);
CREATE INDEX "SchoolPrivacyRollout_state_updatedAt_idx" ON "SchoolPrivacyRollout"("state", "updatedAt");

CREATE TABLE "PrivacyRolloutEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "schoolId" TEXT NOT NULL,
  "actorMembershipId" TEXT NOT NULL,
  "fromState" "SchoolPrivacyRolloutState" NOT NULL,
  "toState" "SchoolPrivacyRolloutState" NOT NULL,
  "expectedVersion" INTEGER NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "readinessSnapshot" JSONB NOT NULL,
  "sessionFingerprint" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PrivacyRolloutEvent_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "privacy_rollout_event_session" CHECK ("sessionFingerprint" ~ '^[0-9a-f]{64}$')
);
CREATE INDEX "PrivacyRolloutEvent_schoolId_createdAt_idx" ON "PrivacyRolloutEvent"("schoolId", "createdAt" DESC);
CREATE INDEX "PrivacyRolloutEvent_schoolId_toState_createdAt_idx" ON "PrivacyRolloutEvent"("schoolId", "toState", "createdAt" DESC);

CREATE FUNCTION schooldb_privacy_rollout_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Privacy rollout events are append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER privacy_rollout_event_no_mutation BEFORE UPDATE OR DELETE ON "PrivacyRolloutEvent"
FOR EACH ROW EXECUTE FUNCTION schooldb_privacy_rollout_event_append_only();
CREATE TRIGGER privacy_rollout_event_no_truncate BEFORE TRUNCATE ON "PrivacyRolloutEvent"
FOR EACH STATEMENT EXECUTE FUNCTION schooldb_privacy_rollout_event_append_only();
