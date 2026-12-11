-- Additive binding for elevated operations. Existing authentication events and
-- login methods are retained; unbound events cannot authorize sensitive work
-- until an authenticated Clerk session claims them.
ALTER TABLE "AuthenticationEvent" ADD COLUMN "sessionFingerprint" VARCHAR(64);

CREATE INDEX "AuthenticationEvent_schoolId_userId_sessionFingerprint_expiresAt_idx"
ON "AuthenticationEvent"("schoolId", "userId", "sessionFingerprint", "expiresAt" DESC);

ALTER TABLE "AuthenticationEvent" ADD CONSTRAINT "authentication_event_session_fingerprint"
CHECK ("sessionFingerprint" IS NULL OR "sessionFingerprint" ~ '^[0-9a-f]{64}$');
