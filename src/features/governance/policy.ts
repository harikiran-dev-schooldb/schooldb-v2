export const ADMISSION_APPROVAL = "ADMISSION_APPROVAL";
export const ATTENDANCE_UNLOCK_APPROVAL = "ATTENDANCE_UNLOCK";
export const GOVERNANCE_ADMIN_ROLES = ["SUPER_ADMIN", "SCHOOL_ADMIN"] as const;

export function isGovernanceAdmin(role: string) {
  return GOVERNANCE_ADMIN_ROLES.some(value => value === role);
}

export function canDecideApproval(input: {
  actorUserId: string; actorRole: string; makerUserId: string;
  checkerUserId: string | null; status: string;
}) {
  return input.status === "PENDING" && isGovernanceAdmin(input.actorRole)
    && input.actorUserId !== input.makerUserId
    && (!input.checkerUserId || input.checkerUserId === input.actorUserId);
}

export function approvalPendingKey(entityId: string) {
  return ADMISSION_APPROVAL + ":" + entityId;
}

export function attendanceUnlockPendingKey(sessionId: string) {
  return ATTENDANCE_UNLOCK_APPROVAL + ":" + sessionId;
}

export function approvalDueAt(now: Date, hours: number) {
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) throw new Error("Invalid approval deadline.");
  return new Date(now.getTime() + hours * 3600000);
}

export function sameApprovalRevision(expected: Date, actual: Date) {
  return expected.getTime() === actual.getTime();
}
