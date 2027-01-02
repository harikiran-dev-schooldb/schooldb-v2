import { privacySafeText } from "./privacy-safe-projection.ts";
const sensitiveKey = /password|passphrase|otp|passcode|pin.?code|verification.?code|one.?time|token|secret|private.?key|api.?key|encryption.?key|recovery|wrapped.?key|ciphertext|decrypted|phone|mobile|email|address|contact.?value|authorization|cookie/i;
export function sanitizeAuditText(value: string): string {
  return privacySafeText(value, "Activity recorded")
    .replace(/Bearer\s+[^\s,;]+/gi, "[protected]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[protected]")
    .replace(/(?:password|token|secret|api[_ -]?key)\s*[:=]\s*[^\s,;]+/gi, "[protected]");
}
export function sanitizeAuditMetadata(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[protected]";
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return sanitizeAuditText(value);
  if (Array.isArray(value)) return value.slice(0, 1000).map(item => sanitizeAuditMetadata(item, depth + 1));
  if (typeof value !== "object") return null;
  return Object.fromEntries(Object.entries(value).slice(0, 100).filter(([key]) => !["__proto__", "constructor", "prototype"].includes(key)).map(([key, item]) => [key, sensitiveKey.test(key) && typeof item !== "boolean" ? "[protected]" : sanitizeAuditMetadata(item, depth + 1)]));
}
