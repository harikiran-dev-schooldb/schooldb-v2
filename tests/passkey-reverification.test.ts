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
const privacyCenterSource = readFileSync(
  new URL(
    "../src/features/privacy/PrivacySecurityCenter.tsx",
    import.meta.url,
  ),
  "utf8",
);
const privacyPolicySource = readFileSync(
  new URL(
    "../src/features/privacy/privacy-policy.ts",
    import.meta.url,
  ),
  "utf8",
);

test("trusted device security actions trigger Clerk reverification without passkey controls", () => {
  assert.match(source, /revokeSessionWithReverification = useReverification/);
  assert.match(source, /isReverificationCancelledError/);
  assert.doesNotMatch(source, /createPasskey|Add passkey|Your passkeys/);
});

test("privacy updates explicitly disable passkeys and accept clients that omit the legacy field", () => {
  assert.match(privacyCenterSource, /passkeyEnabled: false/);
  assert.match(privacyPolicySource, /passkeyEnabled: z\.boolean\(\)\.optional\(\)\.default\(false\)/);
});
