export const MAX_PROVISION_ATTEMPTS = 6;
export const PROVISION_LEASE_MS = 5 * 60_000;

export function provisionOutcome(status: "PROVISIONED" | "SKIPPED" | "FAILED", attempts: number, now: Date) {
  if (status === "PROVISIONED") return { status: "READY", nextAttemptAt: now };
  if (status === "SKIPPED") return { status: "BLOCKED", nextAttemptAt: now };
  if (attempts >= MAX_PROVISION_ATTEMPTS) return { status: "FAILED", nextAttemptAt: now };
  return { status: "PENDING", nextAttemptAt: new Date(now.getTime() + Math.min(60, 2 ** attempts) * 60_000) };
}
