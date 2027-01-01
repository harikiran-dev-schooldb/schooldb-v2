// Development-only boundary flag scoped to one synthetic test school. Do not
// enable legacy phone redaction globally for Standard-mode schools.
export function contactAccessPreviewEnabled(schoolId: string) {
  return process.env.NODE_ENV !== "production" && process.env.CONTACT_ACCESS_PREVIEW_SCHOOL_ID === schoolId && Boolean(schoolId);
}

// Scoped staff contact access requests & Principal approvals are enabled for
// all active schools. Legacy phone redaction remains governed separately by
// contactPrivacyEnforced().
export function contactAccessWorkspaceEnabled(schoolId: string) {
  return Boolean(schoolId);
}

export function contactPrivacyBoundaryActive(input: {
  previewEnabled: boolean;
  privacyMode?: "STANDARD" | "SCHOOL_ENCRYPTED" | "NO_COLLECTION" | null;
  productionEnabled?: boolean | null;
  rolloutState?: string | null;
  emergencyHoldRecorded?: boolean;
}) {
  return input.previewEnabled
    || input.privacyMode === "SCHOOL_ENCRYPTED"
    || input.privacyMode === "NO_COLLECTION"
    || input.productionEnabled === true
    || input.rolloutState === "EMERGENCY_PROTECTION_HOLD"
    // A recovery transition must not restore access to legacy plaintext.
    || input.emergencyHoldRecorded === true;
}

export const CONTACT_PHONE_FIELDS = ["phone","alternatePhone","fatherPhone","motherPhone","guardianPhone"] as const;
const CONTACT_VALUE_FIELDS = [
  ...CONTACT_PHONE_FIELDS, "doctorPhone", "email", "fatherEmail", "motherEmail",
  "address", "city", "district", "state", "pincode", "country", "mobile",
  "driverPhone", "attendantPhone", "emergencyContact", "emergencyPhone", "physicianPhone", "parentPhone",
] as const;
// Compatibility name used by existing callers. The enforced boundary covers
// contact emails/addresses and module contacts as well as phone numbers.
export function redactContactPhones<T extends object>(record: T): T {
  const result = { ...record };
  for (const field of CONTACT_VALUE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(result, field)) Object.assign(result, { [field]: null });
  }
  return result;
}

/** JSON response projections may contain nested contact records. Do not mutate
 * database objects or Decimal/Date instances during enforced contact redaction.
 */
const RESPONSE_PHONE_FIELDS = new Set<string>(CONTACT_VALUE_FIELDS.filter(field => field !== "state"));
export function redactContactPhonesDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => redactContactPhonesDeep(item)) as T;
  if (value === null || typeof value !== "object") return value;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  const entries = Object.entries(value);
  const contactRecord = entries.some(([key]) => RESPONSE_PHONE_FIELDS.has(key));
  // A workflow's `state` is not a postal address. Redact postal state when it
  // belongs to a contact-bearing object without erasing unrelated workflow state.
  return Object.fromEntries(entries.map(([key, item]) => [key, RESPONSE_PHONE_FIELDS.has(key) || (key === "state" && contactRecord) ? null : redactContactPhonesDeep(item)])) as T;
}
