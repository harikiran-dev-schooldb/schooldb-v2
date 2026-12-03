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

test("passkey and device security actions trigger Clerk reverification", () => {
  assert.match(source, /createPasskeyWithReverification = useReverification/);
  assert.match(source, /removePasskeyWithReverification = useReverification/);
  assert.match(source, /revokeSessionWithReverification = useReverification/);
  assert.match(source, /isReverificationCancelledError/);
});
