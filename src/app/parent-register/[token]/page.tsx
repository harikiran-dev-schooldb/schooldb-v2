import { notFound } from "next/navigation";

import { ParentRegistrationPage } from "@/features/privacy/ParentRegistrationPage";
import { getValidParentRegistrationInvitation } from "@/features/privacy/service";

export default async function ParentRegisterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await getValidParentRegistrationInvitation(token);
  if (!invitation) notFound();
  return <ParentRegistrationPage token={token} schoolName={invitation.schoolName} expiresAt={invitation.expiresAt} />;
}
