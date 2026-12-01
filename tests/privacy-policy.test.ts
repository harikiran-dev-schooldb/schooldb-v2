import assert from "node:assert/strict";
import test from "node:test";

import {
  canManageSchoolPrivacy,
  effectivePrivacyPolicy,
  isPrincipalDesignation,
  normalizeDesignation,
} from "../src/features/privacy/privacy-policy-core.ts";

test("normalizes Principal designation without creating a new role", () => {
  assert.equal(normalizeDesignation("  Principal  "), "PRINCIPAL");
  assert.equal(isPrincipalDesignation("principal"), true);
  assert.equal(isPrincipalDesignation("Vice Principal"), false);
});

test("limits school privacy management to Super Admin and designated Principal", () => {
  assert.equal(canManageSchoolPrivacy({ role: "SUPER_ADMIN" }), true);
  assert.equal(canManageSchoolPrivacy({ role: "SCHOOL_ADMIN", designation: "Principal" }), true);
  assert.equal(canManageSchoolPrivacy({ role: "SCHOOL_ADMIN", designation: "School Administrator" }), false);
  assert.equal(canManageSchoolPrivacy({ role: "TEACHER", designation: "Principal" }), false);
});

test("preserves mobile OTP for existing schools and disables it outside Standard mode", () => {
  assert.equal(effectivePrivacyPolicy(null).mobileOtpEnabled, true);
  assert.equal(effectivePrivacyPolicy({ mode: "SCHOOL_ENCRYPTED" }).mobileOtpAvailable, false);
  assert.equal(effectivePrivacyPolicy({ mode: "NO_COLLECTION" }).mobileOtpAvailable, false);
});
