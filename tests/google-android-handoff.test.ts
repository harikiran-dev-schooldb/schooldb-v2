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
