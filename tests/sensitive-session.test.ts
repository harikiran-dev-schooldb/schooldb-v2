import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { sensitiveSessionFingerprint } from "../src/lib/sensitive-session-core.ts";

test("sensitive session fingerprints bind the Clerk session and school", () => {
  const a = sensitiveSessionFingerprint("school-a", "session-a");
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, sensitiveSessionFingerprint("school-a", "session-b"));
  assert.notEqual(a, sensitiveSessionFingerprint("school-b", "session-a"));
});

test("sensitive authorization requires an exact bound unexpired event", () => {
  const source = readFileSync(new URL("../src/lib/sensitive-session.ts", import.meta.url), "utf8");
  assert.match(source, /sessionFingerprint: fingerprint, expiresAt: \{ gt: new Date\(\) \}/);
  assert.match(source, /id: actor\.userId, clerkUserId: identity\.userId/);
});

test("contact approval uses the same Clerk-session fingerprint", () => {
  const source = readFileSync(new URL("../src/features/contact-access/service.ts", import.meta.url), "utf8");
  assert.match(source, /sensitiveSessionFingerprint\(membership\.schoolId, identity\.sessionId\)/);
  assert.match(source, /sessionFingerprint: context\.sessionFingerprint, expiresAt:/);
});
