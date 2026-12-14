import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const androidGoogleProof = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const androidGoogleRedeem = z.object({
  schoolSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100).or(z.literal("")),
  code: z.string().regex(/^[A-Za-z0-9_-]+$/).max(5000),
  verifier: androidGoogleProof,
});

const handoffSchema = z.object({
  schoolSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  universal: z.literal(true).optional(),
  userId: z.string().min(1).max(128),
  ticket: z.string().min(1).max(3000),
  challenge: androidGoogleProof,
  expires: z.number().int(),
  switchProof: z.string().max(2500).optional(),
});

function handoffKey(secret: string) {
  return createHmac("sha256", secret).update("schooldb:android-google-handoff:v1").digest();
}

export function encryptAndroidGoogleHandoff(value: z.infer<typeof handoffSchema>, secret: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", handoffKey(secret), nonce);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString("base64url");
}

export function redeemAndroidGoogleHandoff(input: z.infer<typeof androidGoogleRedeem>, secret: string, now = Date.now()) {
  try {
    const bytes = Buffer.from(input.code, "base64url");
    if (bytes.length <= 28) return null;
    const decipher = createDecipheriv("aes-256-gcm", handoffKey(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const decoded = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    const result = handoffSchema.safeParse(JSON.parse(decoded.toString("utf8")));
    if (!result.success || (input.schoolSlug ? result.data.schoolSlug !== input.schoolSlug : !result.data.universal) || result.data.expires <= now) return null;
    const challenge = createHash("sha256").update(input.verifier).digest("base64url");
    if (!timingSafeEqual(Buffer.from(challenge), Buffer.from(result.data.challenge))) return null;
    // Clerk consumes this ticket on first use. A retry cannot mint another ticket.
    return { ticket: result.data.ticket, userId: result.data.userId, ...(result.data.switchProof ? { switchProof: result.data.switchProof } : {}), ...(result.data.universal ? { schoolSlug: result.data.schoolSlug } : {}) };
  } catch {
    return null;
  }
}
