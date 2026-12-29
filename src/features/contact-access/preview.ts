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
export function redactContactPhones<T extends object>(record: T): T {
  const result = { ...record };
  for (const field of [...CONTACT_PHONE_FIELDS, "doctorPhone"] as const) {
    if (Object.prototype.hasOwnProperty.call(result, field)) Object.assign(result, { [field]: null });
  }
  return result;
}

/** JSON response projections may contain nested student records. Do not mutate
 * database objects or Decimal/Date instances during legacy phone redaction.
 * The five revealable fields and the medical contact are never returned here.
 */
const RESPONSE_PHONE_FIELDS = new Set<string>([...CONTACT_PHONE_FIELDS, "doctorPhone"]);
export function redactContactPhonesDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => redactContactPhonesDeep(item)) as T;
  if (value === null || typeof value !== "object") return value;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, RESPONSE_PHONE_FIELDS.has(key) ? null : redactContactPhonesDeep(item)])) as T;
}
