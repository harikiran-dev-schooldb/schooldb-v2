import assert from "node:assert/strict";
import { test } from "node:test";
import { eligibleGoogleAccountChoices, googleAccountChoices, openGoogleSelection, sealGoogleSelection } from "../src/features/auth/google-account-selection.ts";

const now = 1797180000000;
const secret = "unit-test-secret";
const accounts = [{ id: "one", role: "STUDENT" }, { id: "two", role: "STUDENT" }, { id: "staff", role: "SCHOOL_ADMIN" }];
const proof = { schoolSlug: "demo", email: "parent@gmail.com", candidates: accounts.map(({ id, role }) => ({ id, role })), nonce: "a".repeat(43), expires: now + 300000, androidChallenge: "b".repeat(43) };

test("shared verified email offers separately registered student and staff accounts", () => {
  assert.deepEqual(googleAccountChoices(accounts).map(account => account.id), ["one", "two", "staff"]);
  assert.deepEqual(googleAccountChoices([accounts[0]]), []);
  assert.deepEqual(googleAccountChoices([{ id: "a", role: "TEACHER" }, accounts[2]]).map(account => account.id), ["a", "staff"]);
  assert.deepEqual(googleAccountChoices([accounts[0], { id: "admin", role: "SUPER_ADMIN" }]).map(account => account.role), ["STUDENT", "SUPER_ADMIN"]);
});

test("Google selection is encrypted, school bound, time limited and preserves Android proof", () => {
  const token = sealGoogleSelection(proof, secret);
  assert.deepEqual(openGoogleSelection(token, "demo", secret, now), proof);
  assert.equal(openGoogleSelection(token, "another-school", secret, now), null);
  assert.equal(openGoogleSelection(token, "demo", secret, proof.expires), null);
  assert.equal(openGoogleSelection(token, "demo", "wrong", now), null);
  const altered = (token[0] === "a" ? "b" : "a") + token.slice(1);
  assert.equal(openGoogleSelection(altered, "demo", secret, now), null);
});

test("only original candidates still eligible after fresh lookup can be selected", () => {
  const current = [{ id: "one", role: "STUDENT" }, { id: "two", role: "TEACHER" }, { id: "new", role: "STUDENT" }, { id: "staff", role: "SUPER_ADMIN" }];
  assert.deepEqual(eligibleGoogleAccountChoices(proof, current).map(account => account.id), ["one"]);
});
