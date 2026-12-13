// Only a UUID and a salted fingerprint are stored in this browser tab.
// No names, admission numbers, payment amounts, references or draft text are stored.
import { isPaymentRequestKey } from "./payment-request-identity.ts";

export type PendingPaymentAttempt = { key: string; fingerprint: string };
export function parsePendingPaymentAttempt(value: string | null): PendingPaymentAttempt | null {
  if (value === null) return null;
  const row: unknown = JSON.parse(value);
  if (typeof row !== "object" || row === null || !("key" in row) || !("fingerprint" in row) ||
    typeof row.key !== "string" || !isPaymentRequestKey(row.key) ||
    typeof row.fingerprint !== "string" || !/^[0-9a-f]{64}$/.test(row.fingerprint)) {
    throw new Error("Stored payment retry needs review.");
  }
  return { key: row.key, fingerprint: row.fingerprint };
}
async function digest(value: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,"0")).join("");
}
export async function paymentAttemptSlot(school: string, enrollment: string): Promise<string> {
  return "schooldb:pending-payment:v1:" + await digest(JSON.stringify([school, enrollment]));
}
export async function getPaymentAttempt(storage: Storage, slot: string, identity: string): Promise<PendingPaymentAttempt> {
  const previous = parsePendingPaymentAttempt(storage.getItem(slot));
  const key = previous?.key ?? crypto.randomUUID();
  const fingerprint = await digest(JSON.stringify([key, identity]));
  if (previous && previous.fingerprint !== fingerprint) {
    throw new Error("An earlier payment is unresolved. Use Resolve pending payment before changing the details.");
  }
  const attempt = { key, fingerprint };
  storage.setItem(slot, JSON.stringify(attempt));
  return attempt;
}
export function clearPaymentAttempt(storage: Storage, slot: string, key: string) {
  if (parsePendingPaymentAttempt(storage.getItem(slot))?.key === key) storage.removeItem(slot);
}
