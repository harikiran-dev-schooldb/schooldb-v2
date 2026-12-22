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
    <div className="schooldb-workspace min-h-screen overflow-x-clip bg-background">
      <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:border focus:bg-card focus:p-3">Skip to workspace content</a>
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
      <main id="workspace-main" tabIndex={-1} className="workspace-main mx-auto w-full min-w-0 max-w-[1920px] px-3 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-5 lg:px-7 xl:pt-6 2xl:px-10 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
