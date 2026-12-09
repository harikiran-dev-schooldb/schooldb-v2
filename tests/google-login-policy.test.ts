import { test } from "node:test";
import assert from "node:assert/strict";
import { googleAuthoritativeEmail, uniqueGoogleAccount } from "../src/features/auth/google-login-policy.ts";

test("accepts verified Gmail and Workspace emails", () => {
  assert.equal(googleAuthoritativeEmail({ email: "Teacher@GMAIL.COM", email_verified: true }), "teacher@gmail.com");
  assert.equal(googleAuthoritativeEmail({ email: "teacher@school.example", email_verified: true, hd: "school.example" }), "teacher@school.example");
});
test("rejects unverified and third-party email identities", () => {
  assert.equal(googleAuthoritativeEmail({ email: "teacher@gmail.com", email_verified: false }), null);
  assert.equal(googleAuthoritativeEmail({ email: "teacher@example.org", email_verified: true }), null);
  assert.equal(googleAuthoritativeEmail({ email: "teacher@example.org", email_verified: true, hd: "other.org" }), null);
});
test("never guesses among multiple school accounts", () => {
  assert.equal(uniqueGoogleAccount([]), null);
  assert.equal(uniqueGoogleAccount(["student", "teacher"]), null);
  assert.equal(uniqueGoogleAccount(["teacher"]), "teacher");
});
