import assert from "node:assert/strict";
import { test } from "node:test";
import { eligibleUniversalChoices, openUniversalGoogle, sealUniversalGoogle, universalSchoolChoices } from "../src/features/auth/universal-google-selection.ts";

const now = 1797180000000;
const secret = "test-only-secret";
const candidates = [
  { schoolSlug: "school-one", id: "child-1", role: "STUDENT" },
  { schoolSlug: "school-two", id: "child-2", role: "STUDENT" },
];
const proof = { email: "family@gmail.com", candidates, nonce: "a".repeat(43), expires: now + 300000, androidChallenge: "b".repeat(43) };

test("universal proof preserves school, role, account and Android challenge", () => {
  const token = sealUniversalGoogle(proof, secret);
  assert.deepEqual(openUniversalGoogle(token, secret, now), proof);
  assert.equal(openUniversalGoogle(token, secret, proof.expires), null);
  assert.equal(openUniversalGoogle(token, "wrong", now), null);
  const altered = (token[0] === "a" ? "b" : "a") + token.slice(1);
  assert.equal(openUniversalGoogle(altered, secret, now), null);
});

test("revalidation rejects new school, account and role combinations", () => {
  assert.deepEqual(eligibleUniversalChoices(proof, [
    candidates[0],
    { ...candidates[1], role: "SCHOOL_ADMIN" },
    { ...candidates[1], schoolSlug: "other-school" },
    { ...candidates[1], id: "unverified-child" },
  ]), [candidates[0]]);
});

test("school-level ambiguity permits separately registered staff and student workspaces", () => {
  const staff = { id: "staff", role: "SUPER_ADMIN" };
  const child = { id: "child", role: "STUDENT" };
  assert.deepEqual(universalSchoolChoices([staff]), [staff]);
  assert.deepEqual(universalSchoolChoices([staff, child]), [staff, child]);
  assert.deepEqual(universalSchoolChoices([staff, { id: "admin", role: "SCHOOL_ADMIN" }]), [staff, { id: "admin", role: "SCHOOL_ADMIN" }]);
});
