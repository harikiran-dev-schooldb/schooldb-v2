import { notFound } from "next/navigation";

import { ParentRegistrationPage } from "@/features/privacy/ParentRegistrationPage";
import { isParentInvitationToken, parentInvitationTokenHash } from "@/features/privacy/parent-registration";
import { effectivePrivacyPolicy } from "@/features/privacy/privacy-policy";
import { prisma } from "@/lib/prisma";

export default async function ParentRegisterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isParentInvitationToken(token)) notFound();
  const invitation = await prisma.parentRegistrationInvitation.findUnique({
    where: { tokenHash: parentInvitationTokenHash(token) },
    select: { expiresAt: true, usedAt: true, revokedAt: true, school: { select: { name: true, privacyPolicy: true } } },
  });
  if (!invitation || invitation.revokedAt || invitation.usedAt || invitation.expiresAt <= new Date() || !effectivePrivacyPolicy(invitation.school.privacyPolicy).parentSelfRegistrationEnabled) notFound();
  return <ParentRegistrationPage token={token} schoolName={invitation.school.name} expiresAt={invitation.expiresAt.toISOString()}/>;
}
