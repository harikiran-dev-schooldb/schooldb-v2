import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";

export const GOOGLE_SWITCH_GRANT_MS = 7 * 24 * 60 * 60_000;
export const GOOGLE_SWITCH_BIND_MS = 5 * 60_000;
export const GOOGLE_SWITCH_COOKIE = "__Host-schooldb-google-switch-bind";
const schema = z.object({
  schoolSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  userId: z.string().min(1).max(128),
  email: z.string().email().max(320),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expires: z.number().int(),
  grantExpires: z.number().int(),
});
export type GoogleSwitchProof = z.infer<typeof schema>;

function key(secret: string) {
  return createHmac("sha256", secret).update("schooldb:google-switch-bind:v1").digest();
}
export function switchDigest(secret: string, purpose: "session" | "email" | "nonce", value: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["schooldb:google-switch:v1", purpose, value])).digest("hex");
}
export function createGoogleSwitchProof(input: { schoolSlug: string; userId: string; email: string; grantExpires?: number }, secret: string, now = Date.now()) {
  const value = schema.parse({ ...input, nonce: randomBytes(32).toString("base64url"),
    expires: now + GOOGLE_SWITCH_BIND_MS, grantExpires: input.grantExpires ?? now + GOOGLE_SWITCH_GRANT_MS });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
}
export function readGoogleSwitchProof(token: string | undefined, secret: string, now = Date.now()): GoogleSwitchProof | null {
  if (!token || token.length > 2500) return null;
  try {
    const bytes = Buffer.from(token, "base64url");
    if (bytes.length <= 28) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const value = schema.safeParse(JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8")));
    if (!value.success || value.data.expires <= now || value.data.grantExpires <= now ||
      value.data.grantExpires > now + GOOGLE_SWITCH_GRANT_MS) return null;
    return value.data;
  } catch { return null; }
}
