import { parentInvitationTokenHash } from "./parent-registration";
import { effectivePrivacyPolicy } from "./privacy-policy";
import {
  findParentRegistrationInvitationByTokenHash,
  findPrivacySecurityAuditLogs,
} from "./repository";

export async function listPrivacySecurityAuditLogs(schoolId: string) {
  return findPrivacySecurityAuditLogs(schoolId);
}

export async function getValidParentRegistrationInvitation(token: string) {
  const invitation = await findParentRegistrationInvitationByTokenHash(
    parentInvitationTokenHash(token),
  );
  if (
    !invitation ||
    invitation.revokedAt ||
    invitation.usedAt ||
    invitation.expiresAt <= new Date() ||
    !effectivePrivacyPolicy(invitation.school.privacyPolicy)
      .parentSelfRegistrationEnabled
  ) {
    return null;
  }
  return {
    schoolName: invitation.school.name,
    expiresAt: invitation.expiresAt.toISOString(),
  };
}
