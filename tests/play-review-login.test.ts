import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const send = readFileSync(new URL("../src/app/api/v1/public/auth/send-otp/route.ts", import.meta.url), "utf8");
const verify = readFileSync(new URL("../src/app/api/v1/public/auth/verify-otp/route.ts", import.meta.url), "utf8");

test("review identity cannot bypass generated OTP or WhatsApp delivery", () => {
  assert.doesNotMatch(send, /playReviewOtpFor|reviewOtp/);
  assert.match(send, /if \(!phoneNumberId \|\| !accessToken\)/);
  assert.match(send, /const code = generateOtp\(\)/);
});

test("verified account selection atomically consumes the school-bound challenge", () => {
  assert.match(verify, /consumeChallenge\(challenge\.id, school\.id, \(\) =>/);
  assert.match(verify, /consumedAt: null/);
  assert.match(verify, /claim\.count !== 1/);
});
