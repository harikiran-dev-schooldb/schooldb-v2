import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";

export const UNIVERSAL_GOOGLE_COOKIE = "__Host-schooldb-universal-google";
export const UNIVERSAL_GOOGLE_TTL = 300_000;
const schoolSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const candidate = z.object({ schoolSlug, id: z.string().min(1).max(128), role: z.string().max(32) });
const schema = z.object({
  email: z.string().email().max(320),
  candidates: z.array(candidate).min(1).max(20),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expires: z.number().int(),
  androidChallenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
});
export type UniversalGoogleSelection = z.infer<typeof schema>;
function key(secret: string) {
  return createHmac("sha256", secret).update("schooldb:universal-google:v1").digest();
}
export function sealUniversalGoogle(input: UniversalGoogleSelection, secret: string) {
  const parsed = schema.parse(input);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const bytes = Buffer.concat([cipher.update(JSON.stringify(parsed), "utf8"), cipher.final()]);
  const token = Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
  if (token.length > 3800) throw new Error("Too many workspace choices.");
  return token;
}
export function openUniversalGoogle(token: string | undefined, secret: string, now = Date.now()): UniversalGoogleSelection | null {
  if (!token || token.length > 3800) return null;
  try {
    const bytes = Buffer.from(token, "base64url");
    if (bytes.length <= 28) return null;
    const cipher = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
    cipher.setAuthTag(bytes.subarray(12, 28));
    const value = schema.safeParse(JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8")));
    return value.success && value.data.expires > now ? value.data : null;
  } catch { return null; }
}
// Never expand the original verified candidate set or permit role changes.
export function eligibleUniversalChoices<T extends z.infer<typeof candidate>>(proof: UniversalGoogleSelection, choices: readonly T[]) {
  return choices.filter(choice => proof.candidates.some(item => item.schoolSlug === choice.schoolSlug && item.id === choice.id && item.role === choice.role));
}
// Each candidate has already passed the school-scoped registered-email resolver.
// An ambiguous match requires an explicit selection; it does not invalidate
// an independently registered staff login.
export function universalSchoolChoices<T extends { role: string }>(accounts: readonly T[]) {
  return [...accounts];
}
