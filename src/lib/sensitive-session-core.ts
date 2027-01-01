import { createHash } from "node:crypto";

export function sensitiveSessionFingerprint(schoolId: string, sessionId: string) {
  return createHash("sha256").update(JSON.stringify(["schooldb:sensitive-session:v1", schoolId, sessionId])).digest("hex");
}

export function canBindRecentAuthentication(input: {
  clerkUserId: string; sessionUserId: string; sessionStatus: string;
  sessionCreatedAt: number; authenticatedAt: number; expiresAt: number; now: number;
}) {
  const { sessionCreatedAt, authenticatedAt, expiresAt, now } = input;
  const skew = 5_000;
  return Boolean(input.clerkUserId && input.clerkUserId === input.sessionUserId && input.sessionStatus === "active"
    && [sessionCreatedAt, authenticatedAt, expiresAt, now].every(Number.isFinite)
    && expiresAt > authenticatedAt && expiresAt > now
    && authenticatedAt <= now + skew && sessionCreatedAt <= now + skew
    && sessionCreatedAt >= authenticatedAt - skew && sessionCreatedAt < expiresAt);
}
