import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";

export const GOOGLE_SELECTION_COOKIE = "__Host-schooldb-google-selection";
export const GOOGLE_SELECTION_TTL_MS = 5 * 60_000;
export const googleSelectionSchema = z.object({
  schoolSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  email: z.string().email().max(320),
  candidateIds: z.array(z.string().min(1).max(128)).min(1).max(20),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expires: z.number().int(),
  androidChallenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
});
export type GoogleSelection = z.infer<typeof googleSelectionSchema>;

function key(secret: string) {
  return createHmac("sha256", secret).update("schooldb:google-account-selection:v1").digest();
}

// Only already-eligible student accounts participate in shared-email choice.
// Mixed staff/student matches never offer privileged staff access on this screen.
export function googleStudentChoices<T extends { id: string; role: string }>(accounts: readonly T[]) {
  if (accounts.length < 2) return [];
  return accounts.filter(account => account.role === "STUDENT");
}

export function sealGoogleSelection(input: GoogleSelection, secret: string) {
  const value = googleSelectionSchema.parse(input);
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), nonce);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const token = Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64url");
  if (token.length > 3800) throw new Error("Too many accounts for Google selection.");
  return token;
}

export function openGoogleSelection(token: string | undefined, schoolSlug: string, secret: string, now = Date.now()): GoogleSelection | null {
  if (!token || token.length > 3800) return null;
  try {
    const bytes = Buffer.from(token, "base64url");
    if (bytes.length <= 28) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const value = googleSelectionSchema.safeParse(JSON.parse(Buffer.concat([
      decipher.update(bytes.subarray(28)), decipher.final(),
    ]).toString("utf8")));
    if (!value.success || value.data.expires <= now || value.data.schoolSlug !== schoolSlug) return null;
    return value.data;
  } catch { return null; }
}

export function eligibleGoogleStudentChoices<T extends { id: string; role: string }>(selection: GoogleSelection, accounts: readonly T[]) {
  const allowed = new Set(selection.candidateIds);
  return accounts.filter(account => account.role === "STUDENT" && allowed.has(account.id));
}
