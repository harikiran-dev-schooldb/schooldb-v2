import { createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey } from "node:crypto";
import { z } from "zod";
import { googleAuthoritativeEmail } from "./google-login-policy";
import { androidGoogleProof } from "./google-android-handoff";

export const GOOGLE_STATE_COOKIE = "__Host-schooldb-google-state";
export const GOOGLE_TICKET_COOKIE = "__Host-schooldb-google-ticket";
export const GOOGLE_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };
export const GOOGLE_ORIGIN = "https://www.schooldb.co.in";
export const GOOGLE_CALLBACK = GOOGLE_ORIGIN + "/api/v1/public/auth/google/callback";

export function googleConfig() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const signingSecret = process.env.CLERK_SECRET_KEY;
  if (process.env.GOOGLE_SIGN_IN_ENABLED !== "true" || !clientId || !clientSecret || !signingSecret) return null;
  return { clientId, clientSecret, signingSecret };
}

export function randomToken() { return randomBytes(32).toString("base64url"); }
export function challengeFor(verifier: string) { return createHash("sha256").update(verifier).digest("base64url"); }

export function seal(value: object, secret: string) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return payload + "." + createHmac("sha256", secret).update(payload).digest("base64url");
}

export function unseal(value: string | undefined, secret: string): unknown {
  if (!value || value.length > 4000) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); }
  catch { return null; }
}

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
export const stateSchema = z.object({ schoolSlug: slug.or(z.literal("")), state: z.string().length(43), nonce: z.string().length(43), verifier: z.string().length(43), expires: z.number().int(), androidChallenge: androidGoogleProof.optional() });
export const ticketSchema = z.object({ schoolSlug: slug, ticket: z.string().min(1).max(3000), role: z.string(), expires: z.number().int() });

const claimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  azp: z.string().optional(),
  sub: z.string().min(1),
  nonce: z.string(),
  exp: z.number(),
  iat: z.number(),
  email: z.string(),
  email_verified: z.boolean(),
  hd: z.string().optional(),
});

export async function exchangeGoogleCode(code: string, state: z.infer<typeof stateSchema>, config: NonNullable<ReturnType<typeof googleConfig>>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: GOOGLE_CALLBACK, grant_type: "authorization_code", code_verifier: state.verifier }),
    cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Google code exchange failed.");
  const tokens = z.object({ id_token: z.string().max(16000) }).parse(await response.json());
  const [header, payload, signature, extra] = tokens.id_token.split(".");
  if (!header || !payload || !signature || extra !== undefined) throw new Error("Invalid Google identity.");
  const parsedHeader = z.object({ alg: z.literal("RS256"), kid: z.string().min(1) }).parse(JSON.parse(Buffer.from(header, "base64url").toString("utf8")));
  const keysResponse = await fetch("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!keysResponse.ok) throw new Error("Google signing keys unavailable.");
  const keys = z.object({ keys: z.array(z.object({ kid: z.string(), kty: z.literal("RSA"), n: z.string(), e: z.string() }).passthrough()) }).parse(await keysResponse.json());
  const key = keys.keys.find(item => item.kid === parsedHeader.kid);
  if (!key || !verify("RSA-SHA256", Buffer.from(header + "." + payload), createPublicKey({ key: key as JsonWebKey, format: "jwk" }), Buffer.from(signature, "base64url"))) throw new Error("Invalid Google signature.");
  const claims = claimsSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== config.clientId || (claims.azp && claims.azp !== config.clientId) || claims.nonce !== state.nonce || claims.exp <= now || claims.iat > now + 60) throw new Error("Invalid Google identity claims.");
  return googleAuthoritativeEmail(claims);
}
