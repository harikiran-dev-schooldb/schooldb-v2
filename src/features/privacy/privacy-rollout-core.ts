export const PRIVACY_ROLLOUT_STATES = [
  "STANDARD_MODE",
  "PRIVACY_PREPARATION",
  "SYNTHETIC_TESTING",
  "MIGRATION_VERIFICATION",
  "RESTRICTED_PILOT",
  "PRODUCTION_READINESS",
  "APPROVED_PRIVACY_ACTIVATION",
  "EMERGENCY_PROTECTION_HOLD",
] as const;

export type PrivacyRolloutState = typeof PRIVACY_ROLLOUT_STATES[number];
export type PrivacyReadiness = {
  vaultActive: boolean;
  recoveryVerified: boolean;
  trustedDeviceReady: boolean;
  contactMigrationVerified: boolean;
  accountMigrationReady: boolean;
  noPendingKeyRotation: boolean;
  encryptedCopiesReconciled: boolean;
  exposureAuditComplete: boolean;
  independentSecurityReviewVerified: boolean;
  backupRecoveryDrillVerified: boolean;
  productionSecretsRotated: boolean;
};

const order = PRIVACY_ROLLOUT_STATES.slice(0, 7);
const productionReadinessKeys = [
  "vaultActive", "recoveryVerified", "trustedDeviceReady", "contactMigrationVerified",
  "accountMigrationReady", "noPendingKeyRotation", "encryptedCopiesReconciled",
  "exposureAuditComplete", "independentSecurityReviewVerified",
  "backupRecoveryDrillVerified", "productionSecretsRotated",
] satisfies Array<keyof PrivacyReadiness>;

export function rolloutBlockers(target: PrivacyRolloutState, readiness: PrivacyReadiness) {
  const required: Array<keyof PrivacyReadiness> = target === "PRIVACY_PREPARATION" ? []
    : target === "SYNTHETIC_TESTING" ? ["vaultActive", "recoveryVerified", "trustedDeviceReady"]
      : target === "MIGRATION_VERIFICATION" ? ["vaultActive", "recoveryVerified", "trustedDeviceReady", "noPendingKeyRotation"]
        : target === "RESTRICTED_PILOT" ? ["vaultActive", "recoveryVerified", "trustedDeviceReady", "contactMigrationVerified", "encryptedCopiesReconciled"]
          : target === "PRODUCTION_READINESS" || target === "APPROVED_PRIVACY_ACTIVATION"
            ? productionReadinessKeys
            : [];
  return required.filter(key => readiness[key] !== true);
}

export function privacyRolloutDecision(input: {
  current: PrivacyRolloutState;
  target: PrivacyRolloutState;
  readiness: PrivacyReadiness;
  explicitActivation: boolean;
}) {
  if (input.target === "EMERGENCY_PROTECTION_HOLD") return { allowed: true, blockers: [] as Array<keyof PrivacyReadiness> };
  if (input.current === "EMERGENCY_PROTECTION_HOLD" && input.target !== "PRIVACY_PREPARATION") return { allowed: false, blockers: ["exposureAuditComplete"] as Array<keyof PrivacyReadiness> };
  if (input.current === "EMERGENCY_PROTECTION_HOLD" && input.target === "PRIVACY_PREPARATION") return { allowed: true, blockers: [] as Array<keyof PrivacyReadiness> };
  const currentIndex = order.indexOf(input.current);
  const targetIndex = order.indexOf(input.target);
  if (currentIndex < 0 || targetIndex !== currentIndex + 1) return { allowed: false, blockers: [] as Array<keyof PrivacyReadiness> };
  const blockers = rolloutBlockers(input.target, input.readiness);
  if (input.target === "APPROVED_PRIVACY_ACTIVATION" && !input.explicitActivation) blockers.push("exposureAuditComplete");
  return { allowed: blockers.length === 0, blockers: [...new Set(blockers)] };
}

// This stays false until the full 7.3 exposure audit, encrypted delivery,
// authenticated role matrix, independent protocol review, provider PITR drill
// and production credential rotation have passed with external evidence.
export const PRODUCTION_PRIVACY_RELEASE_ENABLED = false;
