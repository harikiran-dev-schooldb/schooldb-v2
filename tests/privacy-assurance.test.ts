import assert from "node:assert/strict";
import test from "node:test";

import { privacyAssuranceSummary } from "../src/features/privacy/privacy-assurance-core.ts";

test("inactive vault never claims encryption readiness", () => {
  const result = privacyAssuranceSummary({
    vaultStatus: null,
    verifiedRecoveryCopies: 0,
    approvedBrowsers: 0,
    contactMigrationStatus: "BLOCKED",
    privacyMode: "STANDARD",
  });
  assert.equal(result.vaultReady, false);
  assert.equal(result.contactMigrationVerified, false);
  assert.equal(result.encryptedMode, false);
  assert.equal(result.blockers.length, 5);
  assert.match(result.principalExplanation, /Legacy plaintext contacts may still exist/);
});

test("active vault with missing recovery does not count as ready", () => {
  const result = privacyAssuranceSummary({
    vaultStatus: "ACTIVE",
    verifiedRecoveryCopies: 1,
    approvedBrowsers: 1,
    contactMigrationStatus: "BLOCKED",
    privacyMode: "STANDARD",
  });
  assert.equal(result.vaultReady, false);
  assert.ok(result.blockers.some((b) => b.includes("Two verified")));
});

test("active vault protects saved encrypted copies, not every record", () => {
  const result = privacyAssuranceSummary({
    vaultStatus: "ACTIVE",
    verifiedRecoveryCopies: 2,
    approvedBrowsers: 1,
    contactMigrationStatus: "BLOCKED",
    privacyMode: "STANDARD",
  });
  assert.equal(result.vaultReady, true);
  assert.equal(result.contactMigrationVerified, false);
  assert.match(result.principalExplanation, /Only records actually saved as encrypted Vault copies/);
  assert.match(result.principalExplanation, /Legacy plaintext contacts may still exist/);
});

test("verified mode still does not guarantee zero-access or permanent erasure", () => {
  const result = privacyAssuranceSummary({
    vaultStatus: "ACTIVE",
    verifiedRecoveryCopies: 2,
    approvedBrowsers: 2,
    contactMigrationStatus: "VERIFIED",
    privacyMode: "SCHOOL_ENCRYPTED",
  });
  assert.deepEqual(result.blockers, []);
  assert.match(result.principalExplanation, /historical backups/);
  assert.match(result.principalExplanation, /Do not promise that leaks are impossible/);
  assert.match(result.principalExplanation, /SchoolDB can never access any school information/);
});
