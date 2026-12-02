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

/** Refresh requires an explicit failed review of the exact current fixture and
 * ciphertext revision. A stale or missing receipt never authorizes replacement. */
export function studentRefreshReviewMatches(input:{
  sourceUpdatedAt:Date;recordUpdatedAt:Date;keyVersion:number;
  review:{sourceUpdatedAt:Date;recordUpdatedAt:Date;keyVersion:number;outcome:string}|null;
}) {
  const r=input.review;
  return !!r && (r.outcome==="MISMATCH" || r.outcome==="UNREADABLE")
    && r.sourceUpdatedAt.getTime()===input.sourceUpdatedAt.getTime()
    && r.recordUpdatedAt.getTime()===input.recordUpdatedAt.getTime()
    && r.keyVersion===input.keyVersion;
}
