import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("OTP has cross-school identifier limits", () => {
  assert.match(source("src/app/api/v1/public/auth/send-otp/route.ts"), /otp-send-global-phone/);
  assert.match(source("src/app/api/v1/public/auth/send-otp/route.ts"), /otp-send-global-email/);
  assert.match(source("src/app/api/v1/public/auth/verify-otp/route.ts"), /otp-verify-global/);
});
test("API response defaults to no-store and internal route headers are overwritten", () => {
  assert.match(source("src/lib/response.ts"), /private, no-store/);
  assert.match(source("src/proxy.ts"), /requestHeaders.delete\("x-school-pathname"\)/);
});
test("push previews keep message contents in the authenticated inbox", () => {
  const push = source("src/features/notifications/push.ts");
  assert.doesNotMatch(push, /body: announcement.body/);
  assert.match(push, /const notificationTitle = "SchoolDB update"/);
  assert.match(push, /title: notificationTitle/);
});
