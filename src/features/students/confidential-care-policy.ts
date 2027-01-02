import { canManageSchoolPrivacy } from "../privacy/privacy-policy-core.ts";
export const CONCERN_CATEGORIES = ["ATTENDANCE", "BEHAVIOUR", "FAMILY", "LEARNING", "WELLBEING", "OTHER"] as const;
export const CONCERN_STATUSES = ["OPEN", "FOLLOW_UP", "RESOLVED"] as const;
export function canReviewStudentConcern(actor: {
  role: string;
  designation?: string | null;
  isActive?: boolean;
  isPrivacyAuthority?: boolean;
}) {
  return canManageSchoolPrivacy(actor);
}
export function canSubmitStudentConcern(actor: { role: string }) {
  return ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"].includes(actor.role);
}
