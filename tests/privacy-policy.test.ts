import assert from "node:assert/strict";
import test from "node:test";

import {
  canConfigurePlatformPrivacy,
  canManageSchoolPrivacy,
  canOwnSchoolVault,
  effectivePrivacyPolicy,
  isPrincipalDesignation,
  normalizeDesignation,
} from "../src/features/privacy/privacy-policy-core.ts";

test("normalizes Principal designation without creating a new role", () => {
  assert.equal(normalizeDesignation("  Principal  "), "PRINCIPAL");
  assert.equal(isPrincipalDesignation("principal"), true);
  assert.equal(isPrincipalDesignation("Vice Principal"), false);
});

test("CV-01 & CV-02: limits school privacy management to explicit school Privacy Authority (never Super Admin or designation string alone)", () => {
  assert.equal(canConfigurePlatformPrivacy({ role: "SUPER_ADMIN" }), true);
  assert.equal(canManageSchoolPrivacy({ role: "SUPER_ADMIN" }), false);
  assert.equal(canManageSchoolPrivacy({ role: "SCHOOL_ADMIN", designation: "Principal" }), false);
  assert.equal(canManageSchoolPrivacy({ role: "SCHOOL_ADMIN", designation: "School Administrator", isPrivacyAuthority: true }), true);
  assert.equal(canManageSchoolPrivacy({ role: "TEACHER", designation: "Principal", isPrivacyAuthority: true }), false);
});

test("CV-01 & CV-02: keeps school vault key ownership strictly with explicit SCHOOL_ADMIN Privacy Authority", () => {
  assert.equal(canOwnSchoolVault({ role: "SCHOOL_ADMIN", designation: "Principal", isPrivacyAuthority: true }), true);
  assert.equal(canOwnSchoolVault({ role: "SCHOOL_ADMIN", designation: "Principal", isPrivacyAuthority: false }), false);
  assert.equal(canOwnSchoolVault({ role: "SUPER_ADMIN", isPrivacyAuthority: true }), false);
  assert.equal(canOwnSchoolVault({ role: "SCHOOL_ADMIN", designation: "Vice Principal" }), false);
});

test("preserves mobile OTP for existing schools and disables it outside Standard mode", () => {
  assert.equal(effectivePrivacyPolicy(null).mobileOtpEnabled, true);
  assert.equal(effectivePrivacyPolicy({ mode: "SCHOOL_ENCRYPTED" }).mobileOtpAvailable, false);
  assert.equal(effectivePrivacyPolicy({ mode: "NO_COLLECTION" }).mobileOtpAvailable, false);
});

test("keeps Clerk passkeys unavailable on this instance", () => {
  assert.equal(effectivePrivacyPolicy(null).passkeyAvailable, false);
  assert.equal(effectivePrivacyPolicy({ passkeyEnabled: true }).passkeyAvailable, false);
  assert.equal(effectivePrivacyPolicy({ passkeyEnabled: false }).passkeyAvailable, false);
});
