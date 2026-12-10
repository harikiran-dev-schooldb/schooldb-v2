import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { PRIVACY_EVENT_KINDS, privacyNotificationContent } from "../src/features/notifications/privacy-events-core.ts";

test("privacy notification templates contain no contact or secret values", () => {
  for (const kind of PRIVACY_EVENT_KINDS) {
    const value = JSON.stringify(privacyNotificationContent(kind));
    assert.doesNotMatch(value, /\b[6-9]\d{9}\b|@[a-z]|recovery code|private key|encryption key|otp\s*[:=-]/i, kind);
  }
});

test("privacy push resolves exactly one active tenant membership", () => {
  const push = readFileSync(new URL("../src/features/notifications/push.ts", import.meta.url), "utf8");
  const service = readFileSync(new URL("../src/features/notifications/service.ts", import.meta.url), "utf8");
  assert.match(push, /targetType === "MEMBERSHIP"/);
  assert.match(push, /id: announcement\.targetId, schoolId: announcement\.schoolId, isActive: true/);
  assert.match(service, /targetType: "MEMBERSHIP", targetId: membership\.id/);
});
