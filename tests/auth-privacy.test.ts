import assert from "node:assert/strict";
import test from "node:test";
import { emailFallbackStatus, emailOtpConfigured, privateMobileLookupToken, schoolDbEmailOtpEnabled } from "../src/features/privacy/auth-privacy-core.ts";

const staff={role:"TEACHER",loginEmailManaged:true,loginEmail:"teacher@example.invalid",loginEmailVerifiedAt:new Date()};
test("only a current verified managed staff email qualifies as proven fallback",()=>{
  assert.equal(emailFallbackStatus(staff),"VERIFIED_STAFF_EMAIL");
  assert.equal(emailFallbackStatus({...staff,loginEmail:null}),"NO_REGISTERED_EMAIL");
  assert.equal(emailFallbackStatus({...staff,loginEmail:"account_a@schooldb.example.com"}),"NO_REGISTERED_EMAIL");
  assert.equal(emailFallbackStatus({...staff,loginEmailVerifiedAt:null}),"EMAIL_NOT_VERIFIED");
  assert.equal(emailFallbackStatus({...staff,loginEmailManaged:false}),"LEGACY_PATH_UNVERIFIED");
  assert.equal(emailFallbackStatus({...staff,role:"PARENT"}),"FAMILY_PATH_UNVERIFIED");
  assert.equal(emailFallbackStatus({...staff,role:"STUDENT"}),"FAMILY_PATH_UNVERIFIED");
});
test("email provider readiness requires all three configuration values",()=>{
  assert.equal(emailOtpConfigured({}),false);
  assert.equal(emailOtpConfigured({RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"fixture",CLERK_SECRET_KEY:"fixture"}),true);
  assert.equal(emailOtpConfigured({RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"fixture",CLERK_SECRET_KEY:" "}),false);
});
test("SchoolDB email OTP requires an explicit production or staging opt-in",()=>{
  const configured={RESEND_API_KEY:"fixture",AUTH_EMAIL_FROM:"fixture",CLERK_SECRET_KEY:"fixture"};
  assert.equal(schoolDbEmailOtpEnabled(configured),false);
  assert.equal(schoolDbEmailOtpEnabled({...configured,SCHOOLDB_EMAIL_OTP_ENABLED:"true"}),true);
  assert.equal(schoolDbEmailOtpEnabled({...configured,SCHOOLDB_STAGING_ENABLED:"true"}),true);
  assert.equal(schoolDbEmailOtpEnabled({...configured,SCHOOLDB_EMAIL_OTP_ENABLED:"false"}),false);
  assert.equal(schoolDbEmailOtpEnabled({SCHOOLDB_EMAIL_OTP_ENABLED:"true"}),false);
});
test("private mobile lookup tokens are normalized, school scoped and secret/version bound",()=>{
  const input={schoolId:"school-a",phone:"9000000000",secret:new Uint8Array(32).fill(1),keyVersion:1};
  const token=privateMobileLookupToken(input);
  assert.match(token,/^[0-9a-f]{64}$/);
  assert.equal(privateMobileLookupToken({...input,phone:"+91 90000 00000"}),token);
  assert.notEqual(privateMobileLookupToken({...input,schoolId:"school-b"}),token);
  assert.notEqual(privateMobileLookupToken({...input,keyVersion:2}),token);
  assert.notEqual(privateMobileLookupToken({...input,secret:new Uint8Array(32).fill(2)}),token);
  assert.throws(()=>privateMobileLookupToken({...input,secret:new Uint8Array(16)}));
  assert.throws(()=>privateMobileLookupToken({...input,phone:"123"}));
});
