import type { Prisma } from "../../generated/prisma/client";

export type RevocationAuditActor = {
  id?: string;
  membershipId?: string;
  schoolId: string;
  userId: string;
  role: string;
  designation?: string | null;
  user: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  };
};

function actorDisplayName(actor: RevocationAuditActor) {
  const name = [actor.user.firstName, actor.user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || actor.designation || actor.user.email || "SchoolDB user";
}

export type RevocationReason =
  | "STAFF_DEACTIVATED"
  | "MEMBERSHIP_REMOVED"
  | "ROLE_CHANGED"
  | "PERMISSIONS_CHANGED"
  | "TEACHER_ASSIGNMENT_REMOVED"
  | "PRIVACY_AUTHORITY_REVOKED"
  | "PRINCIPAL_SUCCESSION"
  | "EMERGENCY_REVOCATION"
  | "RECOVERY_TAKEOVER";

export type RevocationDb = Pick<
  Prisma.TransactionClient,
  | "membership"
  | "contactAccessGrant"
  | "contactAccessRequest"
  | "contactRevealRequest"
  | "contactChangeRequest"
  | "authenticationEvent"
  | "vaultDevice"
  | "auditLog"
>;

export type RevokeStaffAuthorizationsInput = {
  schoolId: string;
  targetMembershipId: string;
  targetUserId: string;
  reason: RevocationReason;
  actor: RevocationAuditActor;
  detail?: string;
  /**
   * When true, revokes active ContactAccessGrant rows and pending reveal/access
   * requests for the target membership. Defaults to true for deactivation,
   * role/authority changes, and emergency/recovery flows.
   */
  revokeContactGrants?: boolean;
  /**
   * When true, expires active sensitive-session AuthenticationEvent records.
   */
  expireSensitiveSessions?: boolean;
  /**
   * When true, revokes approved/pending VaultDevice records for the target user
   * in this school.
   */
  revokeVaultDevices?: boolean;
  /**
   * When true, also clears `isPrivacyAuthority` on the target membership.
   */
  revokePrivacyAuthority?: boolean;
  /**
   * When true, disables `contactAccessRequestsEnabled` on the target membership.
   */
  disableContactRequests?: boolean;
  now?: Date;
};

export type RevokeStaffAuthorizationsResult = {
  authorizationVersionIncremented: boolean;
  contactGrantsRevoked: number;
  contactRequestsRejected: number;
  contactRevealsRevoked: number;
  contactChangesCancelled: number;
  sensitiveSessionsExpired: number;
  vaultDevicesRevoked: number;
  shouldRevokeClerkSessions: boolean;
};

const FULL_ACCOUNT_REVOCATION_REASONS = new Set<RevocationReason>([
  "STAFF_DEACTIVATED",
  "MEMBERSHIP_REMOVED",
  "EMERGENCY_REVOCATION",
]);

const SENSITIVE_SESSION_REVOCATION_REASONS = new Set<RevocationReason>([
  "STAFF_DEACTIVATED",
  "MEMBERSHIP_REMOVED",
  "ROLE_CHANGED",
  "PRIVACY_AUTHORITY_REVOKED",
  "PRINCIPAL_SUCCESSION",
  "EMERGENCY_REVOCATION",
  "RECOVERY_TAKEOVER",
]);

/**
 * Centralized server-side authorization revocation (CV-04).
 *
 * Guarantees immediate database-level revocation within the caller's
 * transaction so subsequent requests fail closed even if external session
 * revocation (e.g. Clerk) is delayed or unavailable. Ordinary permission edits
 * increment `authorizationVersion` without terminating unrelated Clerk logins.
 */
export async function revokeStaffAuthorizations(
  tx: RevocationDb,
  input: RevokeStaffAuthorizationsInput,
): Promise<RevokeStaffAuthorizationsResult> {
  const now = input.now ?? new Date();
  const isFullRevocation = FULL_ACCOUNT_REVOCATION_REASONS.has(input.reason);
  const revokeGrants =
    input.revokeContactGrants ??
    (isFullRevocation ||
      input.reason === "ROLE_CHANGED" ||
      input.reason === "TEACHER_ASSIGNMENT_REMOVED" ||
      input.reason === "PRIVACY_AUTHORITY_REVOKED" ||
      input.reason === "PRINCIPAL_SUCCESSION" ||
      input.reason === "RECOVERY_TAKEOVER");
  const expireSensitive =
    input.expireSensitiveSessions ??
    SENSITIVE_SESSION_REVOCATION_REASONS.has(input.reason);
  const revokeDevices =
    input.revokeVaultDevices ??
    (isFullRevocation ||
      input.reason === "PRIVACY_AUTHORITY_REVOKED" ||
      input.reason === "RECOVERY_TAKEOVER");
  const revokePrivacy =
    input.revokePrivacyAuthority ??
    (isFullRevocation ||
      input.reason === "PRIVACY_AUTHORITY_REVOKED" ||
      input.reason === "RECOVERY_TAKEOVER");
  const disableContactRequests =
    input.disableContactRequests ?? isFullRevocation;

  const actorMembershipId =
    input.actor.membershipId ??
    input.actor.id ??
    (typeof tx.membership.findFirst === "function"
      ? (
          await tx.membership.findFirst({
            where: {
              schoolId: input.schoolId,
              userId: input.actor.userId,
              isActive: true,
            },
            select: { id: true },
          })
        )?.id
      : undefined) ??
    input.actor.userId;

  const membershipUpdate = await tx.membership.updateMany({
    where: { id: input.targetMembershipId, schoolId: input.schoolId },
    data: {
      authorizationVersion: { increment: 1 },
      ...(disableContactRequests ? { contactAccessRequestsEnabled: false } : {}),
      ...(revokePrivacy ? { isPrivacyAuthority: false } : {}),
    },
  });

  const [
    grants,
    requests,
    reveals,
    changes,
    sessions,
    devices,
  ] = await Promise.all([
    revokeGrants
      ? tx.contactAccessGrant.updateMany({
          where: {
            schoolId: input.schoolId,
            membershipId: input.targetMembershipId,
            revokedAt: null,
          },
          data: { revokedAt: now, revokedBy: actorMembershipId },
        })
      : Promise.resolve({ count: 0 }),
    revokeGrants
      ? tx.contactAccessRequest.updateMany({
          where: {
            schoolId: input.schoolId,
            membershipId: input.targetMembershipId,
            status: "PENDING",
          },
          data: { status: "REJECTED", resolvedAt: now, resolvedBy: actorMembershipId },
        })
      : Promise.resolve({ count: 0 }),
    revokeGrants
      ? tx.contactRevealRequest.updateMany({
          where: {
            schoolId: input.schoolId,
            membershipId: input.targetMembershipId,
            status: { in: ["PENDING", "DELIVERED"] },
          },
          data: { status: "REVOKED" },
        })
      : Promise.resolve({ count: 0 }),
    isFullRevocation
      ? tx.contactChangeRequest.updateMany({
          where: {
            schoolId: input.schoolId,
            makerMembershipId: input.targetMembershipId,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
            checkerMembershipId: actorMembershipId,
            decisionReason: input.detail ?? input.reason,
            decidedAt: now,
          },
        })
      : Promise.resolve({ count: 0 }),
    expireSensitive
      ? tx.authenticationEvent.updateMany({
          where: {
            schoolId: input.schoolId,
            userId: input.targetUserId,
            expiresAt: { gt: now },
          },
          data: { expiresAt: now },
        })
      : Promise.resolve({ count: 0 }),
    revokeDevices
      ? tx.vaultDevice.updateMany({
          where: {
            schoolId: input.schoolId,
            userId: input.targetUserId,
            revokedAt: null,
          },
          data: { status: "REVOKED", revokedAt: now },
        })
      : Promise.resolve({ count: 0 }),
  ]);

  await tx.auditLog.create({
    data: {
      schoolId: input.actor.schoolId,
      actorUserId: input.actor.userId,
      actorName: actorDisplayName(input.actor),
      actorRole: input.actor.role,
      module: "STAFF",
      action: isFullRevocation ? "DISABLE" : "UPDATE",
      entityType: "AUTHORIZATION_REVOCATION",
      entityId: input.targetMembershipId,
      summary: `Revoked staff authorizations (${input.reason}).`,
      metadata: {
        reason: input.reason,
        contactGrantsRevoked: grants.count,
        contactRequestsRejected: requests.count,
        contactRevealsRevoked: reveals.count,
        contactChangesCancelled: changes.count,
        sensitiveSessionsExpired: sessions.count,
        vaultDevicesRevoked: devices.count,
        privacyAuthorityRevoked: revokePrivacy,
      },
    },
    select: { id: true },
  });

  return {
    authorizationVersionIncremented: membershipUpdate.count === 1,
    contactGrantsRevoked: grants.count,
    contactRequestsRejected: requests.count,
    contactRevealsRevoked: reveals.count,
    contactChangesCancelled: changes.count,
    sensitiveSessionsExpired: sessions.count,
    vaultDevicesRevoked: devices.count,
    shouldRevokeClerkSessions: isFullRevocation,
  };
}
