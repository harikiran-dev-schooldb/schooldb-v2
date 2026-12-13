import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import test from "node:test";
import { androidGoogleRedeem, encryptAndroidGoogleHandoff, redeemAndroidGoogleHandoff } from "../src/features/auth/google-android-handoff.ts";

test("an Android Google handoff is bound to its school, verifier and expiry", () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const schoolSlug = "demo-school";
  const userId = "synthetic-user";
  const ticket = "synthetic-single-use-clerk-ticket";
  const key = "synthetic-test-key";
  const expires = 1_000;
  const code = encryptAndroidGoogleHandoff({ schoolSlug, userId, ticket, challenge, expires }, key);
  const input = androidGoogleRedeem.parse({ schoolSlug, code, verifier });
  assert.deepEqual(redeemAndroidGoogleHandoff(input, key, expires - 1), { ticket, userId });
  assert.equal(redeemAndroidGoogleHandoff(input, key, expires), null);
  assert.equal(redeemAndroidGoogleHandoff({ ...input, schoolSlug: "another-school" }, key, 0), null);
  assert.equal(redeemAndroidGoogleHandoff({ ...input, verifier: randomBytes(32).toString("base64url") }, key, 0), null);
});

test("Android handoff transports Google switch proof only with the correct verifier", () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const schoolSlug = "demo";
  const secret = "test-key";
  const code = encryptAndroidGoogleHandoff({ schoolSlug, userId: "student", ticket: "ticket", challenge, expires: 1000, switchProof: "encrypted-proof" }, secret);
  assert.deepEqual(redeemAndroidGoogleHandoff({ schoolSlug, code, verifier }, secret, 999), {
    userId: "student", ticket: "ticket", switchProof: "encrypted-proof",
  });
  assert.equal(redeemAndroidGoogleHandoff({ schoolSlug, code, verifier: randomBytes(32).toString("base64url") }, secret, 999), null);
});

test("school-free Android redemption accepts only explicitly universal handoffs", () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const secret = "test-key";
  const base = { schoolSlug: "demo", userId: "student", ticket: "ticket", challenge, expires: 1000 };
  const code = encryptAndroidGoogleHandoff({ ...base, universal: true }, secret);
  const input = androidGoogleRedeem.parse({ schoolSlug: "", verifier, code });
  assert.deepEqual(redeemAndroidGoogleHandoff(input, secret, 999), { userId: "student", ticket: "ticket", schoolSlug: "demo" });
  assert.equal(redeemAndroidGoogleHandoff({ ...input, schoolSlug: "other" }, secret, 999), null);
  assert.equal(redeemAndroidGoogleHandoff({ ...input, code: encryptAndroidGoogleHandoff(base, secret) }, secret, 999), null);
});
