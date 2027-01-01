import { SCHOOL_CONTACT_INVENTORY } from "./contact-inventory-core.ts";

export const SERVER_CONTACT_PREFIX = "sdbc1:";
export const SERVER_CONTACT_FIELDS: Record<string, readonly string[]> = {
  ...Object.fromEntries(SCHOOL_CONTACT_INVENTORY.map(entry => [entry.table, [...entry.fields]])),
  User: ["email", "phone"], Membership: ["loginEmail"],
  CommunicationSenderIdentity: ["email", "replyTo"],
  CommunicationMessage: ["senderEmail"], EmailIntegration: ["mailboxEmail"],
  BusinessLead: ["email", "phone"], BusinessDocument: ["contactEmail"],
};
export const SERVER_CONTACT_JSON_FIELDS: Record<string, readonly string[]> = { SchoolAdministrationProfile: ["profile"] };
export function serverContactEnabled(env: Record<string, string | undefined> = process.env) {
  return env.SCHOOLDB_SERVER_CONTACT_ENCRYPTION_ENABLED === "true";
}
export function serverContactStrict(env: Record<string, string | undefined> = process.env) {
  return env.SCHOOLDB_SERVER_CONTACT_ENCRYPTION_STRICT === "true";
}
export function contactLookupValue(field: string, value: string) {
  if (/phone|mobile/i.test(field)) {
    const digits = value.replace(/\D/g, "");
    return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  }
  if (/email|replyTo/i.test(field)) return value.trim().toLowerCase();
  return value.trim();
}
export function fullContactSearch(field: string, value: string) {
  const normalized = contactLookupValue(field, value);
  if (/phone|mobile/i.test(field)) return /^\d{10}$/.test(normalized);
  if (/email|replyTo/i.test(field)) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  return false;
}
