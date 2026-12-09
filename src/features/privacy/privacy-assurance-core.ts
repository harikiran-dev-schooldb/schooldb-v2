export type PrivacyAssuranceInput = {
  vaultStatus: string | null;
  verifiedRecoveryCopies: number;
  approvedBrowsers: number;
  contactMigrationStatus: string;
  privacyMode: string;
};

export type PrivacyAssuranceResult = {
  vaultReady: boolean;
  contactMigrationVerified: boolean;
  encryptedMode: boolean;
  blockers: string[];
  principalExplanation: string;
};

/**
 * Read-only communication of *observed* school privacy prerequisites.
 * Not a certificate, penetration-test result, complete data inventory, or
 * proof of a zero-access system. Never infer the safety of legacy plaintext
 * from the existence of an encrypted copy.
 */
export function privacyAssuranceSummary(input: PrivacyAssuranceInput): PrivacyAssuranceResult {
  const vaultReady =
    input.vaultStatus === "ACTIVE" &&
    input.verifiedRecoveryCopies >= 2 &&
    input.approvedBrowsers >= 1;
  const contactMigrationVerified = input.contactMigrationStatus === "VERIFIED";
  const encryptedMode = input.privacyMode === "SCHOOL_ENCRYPTED";

  const blockers: string[] = [];
  if (input.vaultStatus !== "ACTIVE") blockers.push("Contact Vault is not active.");
  if (input.verifiedRecoveryCopies < 2) blockers.push("Two verified recovery copies are required.");
  if (input.approvedBrowsers < 1) blockers.push("An approved Principal browser is required.");
  if (!contactMigrationVerified) blockers.push("Legacy plaintext contact migration is not verified.");
  if (!encryptedMode) blockers.push("The school is not operating in school-encrypted privacy mode.");

  const principalExplanation = [
    "SchoolDB uses school membership and role-based permissions to restrict ordinary access.",
    vaultReady
      ? "The Contact Vault has an active key, verified offline recovery, and an approved browser. Only records actually saved as encrypted Vault copies receive its special database-level protection."
      : "Contact Vault protection cannot be represented as fully ready for this school.",
    contactMigrationVerified
      ? "Contact migration is marked verified, but historical backups, other modules and third-party services require separate review."
      : "Legacy plaintext contacts may still exist in ordinary school records and are not made private just by activating the Vault.",
    encryptedMode
      ? "The school-encrypted mode is selected; this alone is not an independent security certification."
      : "School-encrypted operating mode is not enabled.",
    "Do not promise that leaks are impossible or that SchoolDB can never access any school information. The hosted application, authorized users, devices and retained backups remain relevant risks.",
  ].join(" ");

  return { vaultReady, contactMigrationVerified, encryptedMode, blockers, principalExplanation };
}
