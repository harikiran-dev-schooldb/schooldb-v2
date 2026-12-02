import type { ContactVaultPayload } from "./vault-contract.ts";

// A single field inventory for the copy-only migration. Null means absent; empty
// strings and formatting are deliberately preserved, never normalized away.
export const CONTACT_MIGRATION_FIELDS = [
  "phone", "alternatePhone", "email", "address", "city", "district", "state",
  "pincode", "country", "fatherPhone", "fatherEmail", "motherPhone", "motherEmail",
  "guardianPhone", "doctorPhone",
] as const satisfies readonly (keyof ContactVaultPayload)[];

export type ContactMigrationSource = Record<(typeof CONTACT_MIGRATION_FIELDS)[number], string | null>;

export function contactMigrationPayload(source: ContactMigrationSource): ContactVaultPayload {
  const result: ContactVaultPayload = {};
  for (const field of CONTACT_MIGRATION_FIELDS) {
    const value = source[field];
    if (value !== null) result[field] = value;
  }
  return result;
}

export function contactMigrationMatches(expected: ContactVaultPayload, actual: unknown): boolean {
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  const value = actual as Record<string, unknown>;
  const fields = Object.keys(expected);
  return Object.keys(value).length === fields.length &&
    fields.every(field => Object.hasOwn(value, field) && value[field] === expected[field as keyof ContactVaultPayload]);
}

export function contactMigrationPreviewEnabled(env: Record<string, string | undefined>) {
  return env.SCHOOLDB_STAGING_ENABLED === "true" && env.SCHOOLDB_CONTACT_MIGRATION_PREVIEW_ENABLED === "true";
}
