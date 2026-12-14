import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { SelfServiceHeader } from "@/components/self-service/SelfServiceHeader";
import { WorkspaceEntryTransition } from "@/components/layout/WorkspaceEntryTransition";
import { listAccessibleStudents } from "@/lib/student-access";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { unreadNotificationCount } from "@/features/notifications/service";
import { requireMembership } from "@/lib/auth";
import { isOperationalRole, isSelfServiceRole } from "@/lib/access-control";

export default async function SelfServiceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const routeMembership = await requireMembership(schoolSlug);
  if (isOperationalRole(routeMembership.role)) redirect(`/${schoolSlug}`);
  if (!isSelfServiceRole(routeMembership.role)) redirect("/");

  const [{ membership, students }, unreadCount] = await Promise.all([
    listAccessibleStudents(schoolSlug),
    unreadNotificationCount(schoolSlug),
  ]);
  const schoolLogo = publicSchoolLogoUrl(
    schoolSlug,
    membership.school.logo,
    membership.school.updatedAt,
  );

  return (
    <div className="min-h-screen bg-background">
      <WorkspaceEntryTransition
        schoolSlug={schoolSlug}
        schoolName={membership.school.name}
        schoolLogo={schoolLogo}
      />
      <SelfServiceHeader
        schoolName={membership.school.name}
        schoolLogo={schoolLogo}
        schoolSlug={schoolSlug}
        role={membership.role}
        showStudentPicker={students.length > 1}
        unreadCount={unreadCount}
      />
      <main className="mx-auto w-full max-w-[92rem] px-3 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] print:max-w-none print:p-0 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}
