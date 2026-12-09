import { normalizeLoginEmail } from "./otp-identifiers.ts";

export function googleAuthoritativeEmail(claims: { email?: unknown; email_verified?: unknown; hd?: unknown }): string | null {
  if (claims.email_verified !== true || typeof claims.email !== "string") return null;
  const email = normalizeLoginEmail(claims.email);
  if (!email) return null;
  // Google is authoritative for Gmail and Google Workspace addresses only.
  if (email.endsWith("@gmail.com")) return email;
  if (typeof claims.hd === "string" && claims.hd.toLowerCase() === email.split("@")[1]) return email;
  return null;
}

export function uniqueGoogleAccount<T>(accounts: readonly T[]): T | null {
  return accounts.length === 1 ? accounts[0] : null;
}
