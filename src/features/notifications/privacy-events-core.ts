export const PRIVACY_EVENT_KINDS = [
  "CONTACT_ACCESS_REQUESTED", "CONTACT_ACCESS_APPROVED", "CONTACT_ACCESS_REJECTED", "CONTACT_ACCESS_REVOKED",
  "CONTACT_CHANGE_REQUESTED", "CONTACT_CHANGE_APPROVED", "CONTACT_CHANGE_REJECTED", "SUSPICIOUS_ACCESS", "UNUSUAL_REVEAL_ACTIVITY", "UNAUTHORIZED_DEVICE",
  "VAULT_RECOVERY", "KEY_ROTATION", "STAFF_ACCESS_DISABLED", "PRIVACY_READINESS_BLOCKED",
] as const;
export type PrivacyEventKind = typeof PRIVACY_EVENT_KINDS[number];

const content: Record<PrivacyEventKind, { title: string; body: string }> = {
  CONTACT_ACCESS_REQUESTED: { title: "Contact access approval requested", body: "A staff member requested protected contact access. Review the requested school scope." },
  CONTACT_ACCESS_APPROVED: { title: "Contact access approved", body: "The Principal approved your protected contact access request." },
  CONTACT_ACCESS_REJECTED: { title: "Contact access request declined", body: "The Principal declined your protected contact access request." },
  CONTACT_ACCESS_REVOKED: { title: "Contact access revoked", body: "Your protected contact access permission is no longer active." },
  CONTACT_CHANGE_REQUESTED: { title: "Protected contact change requested", body: "A protected contact change is waiting for Principal review." },
  CONTACT_CHANGE_APPROVED: { title: "Protected contact change approved", body: "The Principal approved and applied your protected contact change request." },
  CONTACT_CHANGE_REJECTED: { title: "Protected contact change rejected", body: "The Principal rejected your protected contact change request." },
  SUSPICIOUS_ACCESS: { title: "Suspicious privacy access attempt", body: "SchoolDB blocked repeated unauthorized privacy access attempts." },
  UNUSUAL_REVEAL_ACTIVITY: { title: "Unusual contact reveal activity", body: "Protected contact reveal volume exceeded the configured school threshold." },
  UNAUTHORIZED_DEVICE: { title: "Vault device approval required", body: "A new device requested access to protected Vault operations." },
  VAULT_RECOVERY: { title: "Contact Vault recovery event", body: "A Vault recovery operation requires review in Privacy & Security." },
  KEY_ROTATION: { title: "Contact Vault key rotation", body: "A Contact Vault key rotation event was recorded." },
  STAFF_ACCESS_DISABLED: { title: "Staff contact access disabled", body: "The Principal disabled protected contact access for this account." },
  PRIVACY_READINESS_BLOCKED: { title: "Privacy readiness needs attention", body: "One or more mandatory privacy rollout checks are incomplete." },
};

export function privacyNotificationContent(kind: PrivacyEventKind) {
  return content[kind];
}
