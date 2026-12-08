import { canOwnSchoolVault } from "./privacy-policy-core.ts";

export const CONTACT_FIELDS = ["phone", "alternatePhone", "fatherPhone", "motherPhone", "guardianPhone", "linkedParentPhone"] as const;
export const CONTACT_REASONS = ["ATTENDANCE", "EMERGENCY", "PARENT_MEETING", "OTHER"] as const;
export const CONTACT_REVEAL_SECONDS = 20;
export type ContactField = typeof CONTACT_FIELDS[number];
export type ContactReason = typeof CONTACT_REASONS[number];
export type Actor = { id: string; schoolId: string; role: string; designation?: string | null; isActive: boolean };
export type Placement = { schoolId: string; academicYearId: string; classId: string; sectionId: string; active: boolean; academicYearActive: boolean };
export type ContactScope =
  | { kind: "TEACHER_ASSIGNMENTS" }
  | { kind: "SCHOOL_WIDE" }
  | { kind: "SELECTED"; targets: { classId: string; sectionId: string | null }[] };
export type Grant = {
  id: string; schoolId: string; membershipId: string; approvedRole: string;
  approvedBy: string; enabled: boolean; revokedAt: Date | null; expiresAt: Date; scope: ContactScope;
};

export function isContactApprover(actor: Actor) {
  return actor.isActive && canOwnSchoolVault(actor);
}
export function isContactRequester(actor: Actor) {
  return actor.isActive && !isContactApprover(actor) && ["TEACHER", "ACCOUNTANT", "RECEPTIONIST", "SCHOOL_ADMIN"].includes(actor.role);
}
export function validContactScope(role: string, scope: ContactScope): boolean {
  if (role === "TEACHER") return scope.kind === "TEACHER_ASSIGNMENTS";
  if (!["ACCOUNTANT", "RECEPTIONIST", "SCHOOL_ADMIN"].includes(role)) return false;
  if (scope.kind === "SCHOOL_WIDE") return true;
  if (scope.kind !== "SELECTED" || !Array.isArray(scope.targets) || scope.targets.length < 1 || scope.targets.length > 200) return false;
  return scope.targets.every(t => typeof t.classId === "string" && t.classId.length > 0 &&
    (t.sectionId === null || (typeof t.sectionId === "string" && t.sectionId.length > 0)));
}

export function canApproveContactGrant(input: { principal: Actor; requester: Actor; scope: ContactScope; schoolWideConfirmed: boolean; recentAuthentication: boolean; expiresAt: Date; now: Date }) {
  const { principal, requester, scope, expiresAt, now } = input;
  return isContactApprover(principal) && isContactRequester(requester) &&
    principal.schoolId === requester.schoolId && principal.id !== requester.id &&
    input.recentAuthentication && validContactScope(requester.role, scope) &&
    (scope.kind !== "SCHOOL_WIDE" || input.schoolWideConfirmed) &&
    Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > now.getTime();
}

export type RevealDecision = "ALLOW" | "INACTIVE" | "TENANT" | "VAULT_ONLY" | "INVALID_FIELD" | "INVALID_REASON" | "NO_GRANT" | "EXPIRED" | "REVOKED" | "OUT_OF_SCOPE" | "TEACHER_DISABLED";

// All inputs must come from fresh server-side reads (not the request body).
// Call within the same authorization/audit transaction as the one-field read.
// This policy does not provide a vault bridge or authorize legacy fallback.
export function decideContactReveal(input: {
  actor: Actor; studentSchoolId: string; studentActive: boolean;
  privacyMode: string; hasEncryptedContact: boolean; field: string; reason: string;
  grant: Grant | null; studentPlacements: Placement[]; teacherPlacements: Placement[];
  teacherActive: boolean; now: Date;
}): RevealDecision {
  const { actor, grant, now } = input;
  if (!actor.isActive || !input.studentActive) return "INACTIVE";
  if (actor.schoolId !== input.studentSchoolId) return "TENANT";
  if (input.privacyMode !== "STANDARD" || input.hasEncryptedContact) return "VAULT_ONLY";
  if (!(CONTACT_FIELDS as readonly string[]).includes(input.field)) return "INVALID_FIELD";
  if (!(CONTACT_REASONS as readonly string[]).includes(input.reason)) return "INVALID_REASON";
  if (isContactApprover(actor)) return "ALLOW";
  if (!isContactRequester(actor) || !grant || !grant.approvedBy || grant.approvedBy === actor.id ||
      grant.schoolId !== actor.schoolId || grant.membershipId !== actor.id || grant.approvedRole !== actor.role) return "NO_GRANT";
  if (!grant.enabled || grant.revokedAt !== null) return "REVOKED";
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(grant.expiresAt.getTime()) || grant.expiresAt.getTime() <= now.getTime()) return "EXPIRED";
  if (!validContactScope(actor.role, grant.scope)) return "OUT_OF_SCOPE";
  const current = (p: Placement) => p.schoolId === actor.schoolId && p.active && p.academicYearActive;
  const students = input.studentPlacements.filter(current);
  if (actor.role === "TEACHER") {
    if (!input.teacherActive) return "TEACHER_DISABLED";
    const assignments = input.teacherPlacements.filter(current);
    return students.some(s => assignments.some(t => t.academicYearId === s.academicYearId && t.classId === s.classId && t.sectionId === s.sectionId)) ? "ALLOW" : "OUT_OF_SCOPE";
  }
  if (grant.scope.kind === "SCHOOL_WIDE") return "ALLOW";
  if (grant.scope.kind !== "SELECTED") return "OUT_OF_SCOPE";
  const targets = grant.scope.targets;
  return students.some(s => targets.some(t => t.classId === s.classId && (t.sectionId === null || t.sectionId === s.sectionId))) ? "ALLOW" : "OUT_OF_SCOPE";
}

export function maskContact(value: string | null | undefined): string | null {
  // No digits (including last four) are released in ordinary responses.
  return value ? "••••••••••" : null;
}
