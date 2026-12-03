import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(
  new URL(
    "../src/features/auth/components/AccountSecurityPanel.tsx",
    import.meta.url,
  ),
  "utf8",
);

test("trusted device security actions trigger Clerk reverification without passkey controls", () => {
  assert.match(source, /revokeSessionWithReverification = useReverification/);
  assert.match(source, /isReverificationCancelledError/);
  assert.doesNotMatch(source, /createPasskey|Add passkey|Your passkeys/);
});
