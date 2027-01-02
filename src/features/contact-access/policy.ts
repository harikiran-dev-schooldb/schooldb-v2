// Authorization policy for the new contact-access service. No phone data is passed into this module.
import { canOwnSchoolVault } from "../privacy/privacy-policy-core.ts";

export const CONTACT_FIELDS = ["phone", "alternatePhone", "fatherPhone", "motherPhone", "guardianPhone"] as const;
export const VIEW_REASONS = ["ATTENDANCE", "EMERGENCY", "PARENT_MEETING", "OTHER"] as const;
export type ContactField = typeof CONTACT_FIELDS[number];
export type ViewReason = typeof VIEW_REASONS[number];
export type Scope = "ASSIGNED_CLASSES" | "SELECTED" | "SCHOOL_WIDE";
export type Actor = { id: string; schoolId: string; role: string; designation?: string | null; isPrivacyAuthority?: boolean; isActive: boolean; contactAccessRequestsEnabled?: boolean };
export type Grant = { id: string; schoolId: string; membershipId: string; scope: Scope; classIds: readonly string[]; sectionIds: readonly string[]; approvedAt: Date; expiresAt: Date | null; revokedAt: Date | null };
export type Assignment = { academicYearId: string; classId: string; sectionId: string };
export type Enrollment = Assignment & { schoolId: string; active: boolean; academicYearActive: boolean };
export type ScopeSelection = Pick<Grant, "scope" | "classIds" | "sectionIds">;

export function canApproveContactAccess(actor: Actor) {
  return actor.isActive && canOwnSchoolVault(actor);
}
export function isContactRequester(actor: Actor) {
  return actor.isActive && ["TEACHER", "RECEPTIONIST", "ACCOUNTANT", "SCHOOL_ADMIN"].includes(actor.role) && !canApproveContactAccess(actor);
}
export function validContactScope(actor: Actor, selection: ScopeSelection) {
  if (!isContactRequester(actor) || actor.contactAccessRequestsEnabled === false) return false;
  const { scope, classIds, sectionIds } = selection;
  if (classIds.some(id => !id) || sectionIds.some(id => !id)) return false;
  if (actor.role === "TEACHER") return scope === "ASSIGNED_CLASSES" && !classIds.length && !sectionIds.length;
  if (scope === "SCHOOL_WIDE") return !classIds.length && !sectionIds.length;
  return scope === "SELECTED" && classIds.length + sectionIds.length > 0;
}
type ContactScopeInput = {
  actor: Actor; studentSchoolId: string; enrollments: readonly Enrollment[];
  assignments: readonly Assignment[]; activeTeacher: boolean; grant: Grant | null; now: Date;
};

// Scope eligibility is not a decryption authorization. Future mediation must
// independently verify recipient session, field, record revision and key state.
export function contactScopeDecision(input: ContactScopeInput) {
  const { actor, studentSchoolId, grant, now } = input;
  if (!actor.isActive || actor.schoolId !== studentSchoolId) return "DENIED_TENANT_OR_ACCOUNT" as const;
  if (canApproveContactAccess(actor)) return "ALLOWED" as const;
  if (actor.contactAccessRequestsEnabled === false) return "DENIED_STAFF_DISABLED" as const;
  if (!isContactRequester(actor) || !grant || grant.schoolId !== actor.schoolId || grant.membershipId !== actor.id || !validContactScope(actor, grant)) return "DENIED_GRANT" as const;
  if (grant.revokedAt || !Number.isFinite(now.getTime()) || !Number.isFinite(grant.approvedAt.getTime()) || grant.approvedAt > now || (grant.expiresAt !== null && (!Number.isFinite(grant.expiresAt.getTime()) || grant.expiresAt <= now))) return "DENIED_EXPIRED_OR_REVOKED" as const;
  const enrollments = input.enrollments.filter(e => e.schoolId === actor.schoolId && e.active && e.academicYearActive);
  if (actor.role === "TEACHER") {
    if (!input.activeTeacher) return "DENIED_TEACHER_SCOPE" as const;
    return enrollments.some(e => input.assignments.some(a => a.academicYearId === e.academicYearId && a.classId === e.classId && a.sectionId === e.sectionId)) ? "ALLOWED" as const : "DENIED_TEACHER_SCOPE" as const;
  }
  if (grant.scope === "SCHOOL_WIDE") return "ALLOWED" as const;
  return enrollments.some(e => grant.classIds.includes(e.classId) || grant.sectionIds.includes(e.sectionId)) ? "ALLOWED" as const : "DENIED_OFFICE_SCOPE" as const;
}

export function contactAccessDecision(input: ContactScopeInput & { privacyMode: string; hasEncryptedContact: boolean; privacyBoundaryActive?: boolean }) {
  const { actor, studentSchoolId } = input;
  if (!actor.isActive || actor.schoolId !== studentSchoolId) return "DENIED_TENANT_OR_ACCOUNT" as const;
  // Scope eligibility never authorizes legacy plaintext for encrypted records.
  if (input.privacyBoundaryActive || input.privacyMode !== "STANDARD" || input.hasEncryptedContact) return "DENIED_VAULT_MEDIATION_REQUIRED" as const;
  return contactScopeDecision(input);
}
