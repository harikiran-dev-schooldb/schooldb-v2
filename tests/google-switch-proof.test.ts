import assert from "node:assert/strict";
import { test } from "node:test";
import { createGoogleSwitchProof, readGoogleSwitchProof, switchDigest, GOOGLE_SWITCH_GRANT_MS, GOOGLE_SWITCH_BIND_MS } from "../src/features/auth/google-switch-proof.ts";

const secret = "test-only-secret";
const now = 1797180000000;
const input = { schoolSlug: "demo", userId: "child-one", email: "family@gmail.com" };

test("Google session binding proof is encrypted, expiring and tied to its selected account", () => {
  const token = createGoogleSwitchProof(input, secret, now);
  const proof = readGoogleSwitchProof(token, secret, now);
  assert.ok(proof);
  assert.equal(proof.schoolSlug, input.schoolSlug);
  assert.equal(proof.userId, input.userId);
  assert.equal(proof.email, input.email);
  assert.equal(proof.expires, now + GOOGLE_SWITCH_BIND_MS);
  assert.equal(proof.grantExpires, now + GOOGLE_SWITCH_GRANT_MS);
  assert.equal(readGoogleSwitchProof(token, secret, proof.expires), null);
  assert.equal(readGoogleSwitchProof(token, "wrong-secret", now), null);
  const altered = (token[0] === "a" ? "b" : "a") + token.slice(1);
  assert.equal(readGoogleSwitchProof(altered, secret, now), null);
});

test("switching to a sibling never extends the original Google verification lifetime", () => {
  const first = readGoogleSwitchProof(createGoogleSwitchProof(input, secret, now), secret, now);
  assert.ok(first);
  const later = now + 60_000;
  const second = readGoogleSwitchProof(createGoogleSwitchProof({
    ...input, userId: "child-two", grantExpires: first.grantExpires,
  }, secret, later), secret, later);
  assert.ok(second);
  assert.equal(second.grantExpires, first.grantExpires);
  assert.equal(second.userId, "child-two");
  assert.notEqual(first.nonce, second.nonce);
  assert.equal(readGoogleSwitchProof(createGoogleSwitchProof({ ...input, grantExpires: later }, secret, later), secret, later), null);
});

test("hashed session, nonce and email identifiers are domain-separated", () => {
  const value = "same-input";
  assert.notEqual(switchDigest(secret, "session", value), switchDigest(secret, "email", value));
  assert.notEqual(switchDigest(secret, "nonce", value), switchDigest(secret, "session", value));
  assert.notEqual(switchDigest(secret, "email", value), switchDigest("different-secret", "email", value));
  assert.match(switchDigest(secret, "email", value), /^[a-f0-9]{64}$/);
});
