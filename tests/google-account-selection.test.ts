import assert from "node:assert/strict";
import { test } from "node:test";
import { eligibleGoogleStudentChoices, googleStudentChoices, openGoogleSelection, sealGoogleSelection } from "../src/features/auth/google-account-selection.ts";

const now = 1797180000000;
const secret = "unit-test-secret";
const accounts = [{ id: "one", role: "STUDENT" }, { id: "two", role: "STUDENT" }, { id: "staff", role: "SCHOOL_ADMIN" }];
const proof = { schoolSlug: "demo", email: "parent@gmail.com", candidateIds: ["one", "two"], nonce: "a".repeat(43), expires: now + 300000, androidChallenge: "b".repeat(43) };

test("shared verified email offers separate student choices, never privileged staff", () => {
  assert.deepEqual(googleStudentChoices(accounts).map(account => account.id), ["one", "two"]);
  assert.deepEqual(googleStudentChoices([accounts[0]]), []);
  assert.deepEqual(googleStudentChoices([{ id: "a", role: "TEACHER" }, accounts[2]]), []);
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
  const current = [{ id: "one", role: "STUDENT" }, { id: "two", role: "TEACHER" }, { id: "new", role: "STUDENT" }];
  assert.deepEqual(eligibleGoogleStudentChoices(proof, current).map(account => account.id), ["one"]);
});
