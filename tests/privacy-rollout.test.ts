import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { privacyRolloutDecision, rolloutBlockers, type PrivacyReadiness } from "../src/features/privacy/privacy-rollout-core.ts";

const ready: PrivacyReadiness = {
  vaultActive: true, recoveryVerified: true, trustedDeviceReady: true,
  contactMigrationVerified: true, accountMigrationReady: true,
  noPendingKeyRotation: true, encryptedCopiesReconciled: true, exposureAuditComplete: true,
  independentSecurityReviewVerified: true, backupRecoveryDrillVerified: true, productionSecretsRotated: true,
};

test("rollout advances one state at a time and never skips security gates", () => {
  assert.equal(privacyRolloutDecision({ current: "STANDARD_MODE", target: "PRIVACY_PREPARATION", readiness: ready, explicitActivation: false }).allowed, true);
  assert.equal(privacyRolloutDecision({ current: "STANDARD_MODE", target: "SYNTHETIC_TESTING", readiness: ready, explicitActivation: false }).allowed, false);
  assert.equal(privacyRolloutDecision({ current: "SYNTHETIC_TESTING", target: "MIGRATION_VERIFICATION", readiness: { ...ready, recoveryVerified: false }, explicitActivation: false }).allowed, false);
});

test("activation requires every gate and explicit authorization", () => {
  assert.deepEqual(rolloutBlockers("APPROVED_PRIVACY_ACTIVATION", { ...ready, exposureAuditComplete: false }), ["exposureAuditComplete"]);
  assert.equal(privacyRolloutDecision({ current: "PRODUCTION_READINESS", target: "APPROVED_PRIVACY_ACTIVATION", readiness: ready, explicitActivation: false }).allowed, false);
  assert.equal(privacyRolloutDecision({ current: "PRODUCTION_READINESS", target: "APPROVED_PRIVACY_ACTIVATION", readiness: ready, explicitActivation: true }).allowed, true);
});

test("emergency hold is protective and resumes only at preparation", () => {
  assert.equal(privacyRolloutDecision({ current: "RESTRICTED_PILOT", target: "EMERGENCY_PROTECTION_HOLD", readiness: ready, explicitActivation: false }).allowed, true);
  assert.equal(privacyRolloutDecision({ current: "EMERGENCY_PROTECTION_HOLD", target: "STANDARD_MODE", readiness: ready, explicitActivation: false }).allowed, false);
  assert.equal(privacyRolloutDecision({ current: "EMERGENCY_PROTECTION_HOLD", target: "PRIVACY_PREPARATION", readiness: ready, explicitActivation: false }).allowed, true);
});

test("rollout events are append-only and production release remains closed", () => {
  const migration = readFileSync(new URL("../prisma/migrations/20261210140000_school_privacy_rollout/migration.sql", import.meta.url), "utf8");
  const core = readFileSync(new URL("../src/features/privacy/privacy-rollout-core.ts", import.meta.url), "utf8");
  assert.match(migration, /BEFORE UPDATE OR DELETE ON "PrivacyRolloutEvent"/);
  assert.match(migration, /BEFORE TRUNCATE ON "PrivacyRolloutEvent"/);
  assert.match(core, /PRODUCTION_PRIVACY_RELEASE_ENABLED = false/);
  for (const gate of ["independentSecurityReviewVerified", "backupRecoveryDrillVerified", "productionSecretsRotated"]) {
    assert.match(core, new RegExp(gate));
  }
});


test("production readiness denies omitted gates instead of trusting supplied keys", () => {
  const { productionSecretsRotated: omitted, ...incomplete } = ready;
  assert.equal(omitted, true);
  for (const target of ["PRODUCTION_READINESS", "APPROVED_PRIVACY_ACTIVATION"] as const) {
    assert.deepEqual(rolloutBlockers(target, incomplete as PrivacyReadiness), ["productionSecretsRotated"]);
  }
});
