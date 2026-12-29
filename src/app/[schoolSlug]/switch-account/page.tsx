import { redirect } from "next/navigation";

import { AccountSwitcher } from "@/features/auth/components/AccountSwitcher";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { publicSchoolLogoUrl } from "@/lib/school-branding";

export default async function SwitchAccountPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  let membership;
  try {
    membership = await requireMembership(schoolSlug);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect(`/${schoolSlug}/login`);
      if (error.status === 403 || error.status === 404) redirect("/workspaces");
    }
    throw error;
  }
  return (
    <AccountSwitcher
      schoolSlug={schoolSlug}
      schoolName={membership.school.name}
      schoolLogo={publicSchoolLogoUrl(
        schoolSlug,
        membership.school.logo,
        membership.school.updatedAt,
      )}
    />
  );
}
