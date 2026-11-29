import assert from "node:assert/strict";
import { test } from "node:test";
import { registeredEmailInput, staffEmailDisplay, managedStaffChallengeMatches, teacherEmailNeedsRegistration, pendingStaffEmailMatches } from "../src/features/auth/staff-email-policy.ts";
import { emailHash, phoneHash } from "../src/features/auth/otp-identifiers.ts";

const school="test-school";
const email="staff@example.org";
const phone="9876543210";
const base={loginEmailManaged:false,loginEmail:null,loginEmailVerifiedAt:null,user:{email:"account_a@schooldb.example.com"}};
test("staff email is optional and rejects internal reserved identifiers",()=>{
  assert.equal(registeredEmailInput.parse(undefined),undefined);
  assert.equal(registeredEmailInput.parse("  "),"");
  assert.equal(registeredEmailInput.safeParse("invalid").success,false);
  assert.equal(registeredEmailInput.safeParse("account_a@schooldb.example.com").success,false);
});
test("existing real email stays available and internal identifiers are hidden",()=>{
  assert.deepEqual(staffEmailDisplay(base),{email:"",emailStatus:"NOT_REGISTERED"});
  assert.deepEqual(staffEmailDisplay({...base,user:{email:" STAFF@EXAMPLE.ORG "}}),{email,emailStatus:"EXISTING"});
});
test("pending, verified and removed registration states",()=>{
  const pending={...base,loginEmailManaged:true,loginEmail:email};
  assert.equal(staffEmailDisplay(pending).emailStatus,"PENDING");
  assert.equal(staffEmailDisplay({...pending,loginEmailVerifiedAt:new Date()}).emailStatus,"VERIFIED");
  assert.equal(staffEmailDisplay({...pending,loginEmail:null}).emailStatus,"NOT_REGISTERED");
});
test("pending and changed staff addresses cannot redeem old email challenges",()=>{
  const pending={...base,loginEmailManaged:true,loginEmail:email};
  assert.equal(managedStaffChallengeMatches(school,emailHash(school,email),pending,phone),false);
  const verified={...pending,loginEmailVerifiedAt:new Date()};
  assert.equal(managedStaffChallengeMatches(school,emailHash(school,email),verified,phone),true);
  assert.equal(managedStaffChallengeMatches(school,emailHash(school,"old@example.org"),verified,phone),false);
  assert.equal(managedStaffChallengeMatches(school,emailHash("other-school",email),verified,phone),false);
  assert.equal(managedStaffChallengeMatches(school,phoneHash(school,phone),pending,phone),true);
  assert.equal(managedStaffChallengeMatches(school,emailHash(school,email),{...verified,loginEmail:null},phone),false);
});

test("teacher email registration retries a saved contact after a failed login update", () => {
  assert.equal(teacherEmailNeedsRegistration(email, email, "old@example.org"), true);
  assert.equal(teacherEmailNeedsRegistration(email, email, ""), true);
  assert.equal(teacherEmailNeedsRegistration(email, email, null), true);
});
test("teacher email registration handles clearing, unchanged and omitted fields", () => {
  assert.equal(teacherEmailNeedsRegistration("", null, email), true);
  assert.equal(teacherEmailNeedsRegistration("", email, email), true);
  assert.equal(teacherEmailNeedsRegistration("", null, null), false);
  assert.equal(teacherEmailNeedsRegistration(undefined, email, "old@example.org"), false);
  assert.equal(teacherEmailNeedsRegistration(" STAFF@EXAMPLE.ORG ", email, email), false);
});

test("first email OTP confirms only the current pending registered address in the same school", () => {
  const pending = {...base, loginEmailManaged: true, loginEmail: email};
  assert.equal(pendingStaffEmailMatches(school, emailHash(school, email), pending), true);
  assert.equal(pendingStaffEmailMatches(school, emailHash(school, "old@example.org"), pending), false);
  assert.equal(pendingStaffEmailMatches(school, emailHash("other-school", email), pending), false);
  assert.equal(pendingStaffEmailMatches(school, phoneHash(school, phone), pending), false);
  assert.equal(pendingStaffEmailMatches(school, emailHash(school, email), {...pending, loginEmail: null}), false);
  assert.equal(pendingStaffEmailMatches(school, emailHash(school, email), {...pending, loginEmailVerifiedAt: new Date()}), false);
  assert.equal(pendingStaffEmailMatches(school, emailHash(school, email), {...pending, loginEmailManaged: false}), false);
});
