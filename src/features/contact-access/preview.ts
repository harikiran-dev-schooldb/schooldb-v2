// Development-only, explicitly scoped to one synthetic test school. Never enable
// the unfinished contact access rollout in a deployed production build.
export function contactAccessPreviewEnabled(schoolId: string) {
  return process.env.NODE_ENV !== "production" && process.env.CONTACT_ACCESS_PREVIEW_SCHOOL_ID === schoolId && Boolean(schoolId);
}
export const CONTACT_PHONE_FIELDS = ["phone","alternatePhone","fatherPhone","motherPhone","guardianPhone"] as const;
export function redactContactPhones<T extends object>(record: T): T {
  const result = { ...record };
  for (const field of CONTACT_PHONE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(result, field)) Object.assign(result, { [field]: null });
  }
  return result;
}
