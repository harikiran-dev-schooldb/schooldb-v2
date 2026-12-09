import assert from "node:assert/strict";
import test from "node:test";

import {
  createParentInvitationToken,
  isParentInvitationToken,
  parentInvitationTokenHash,
} from "../src/features/privacy/parent-registration.ts";

test("creates high-entropy opaque parent invitation tokens", () => {
  const first = createParentInvitationToken();
  const second = createParentInvitationToken();
  assert.equal(isParentInvitationToken(first), true);
  assert.notEqual(first, second);
  assert.equal(parentInvitationTokenHash(first).length, 64);
  assert.notEqual(parentInvitationTokenHash(first), parentInvitationTokenHash(second));
});

test("rejects malformed invitation tokens", () => {
  assert.equal(isParentInvitationToken("student-id:123"), false);
  assert.equal(isParentInvitationToken("short"), false);
});
