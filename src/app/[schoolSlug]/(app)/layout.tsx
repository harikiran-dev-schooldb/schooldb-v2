import { observeStaffSession } from "@/lib/staff-session-audit";
import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { syncUser } from "@/lib/sync-user";
import { getMembership, getSchoolBySlug } from "@/lib/tenant";
import { SchoolProvider } from "@/contexts/school-context";
import { AppShell } from "@/components/layout/AppShell";
import { isOperationalRole, isSelfServiceRole } from "@/lib/access-control";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";
import { currentTeacherAccess } from "@/lib/auth";
import { isTeacherRouteAllowed } from "@/lib/teacher-access";

export default async function SchoolAppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ schoolSlug: string }>;
}) {
  const [{ userId, sessionId }, { schoolSlug }, requestHeaders] = await Promise.all([
    auth(),
    params,
    headers(),
  ]);

  if (!userId) {
    redirect("/login");
  }

  const user = await syncUser();

  if (!user) {
    redirect("/login");
  }

  const matchedMembership = user.memberships.find(
    (item) => item.school.slug === schoolSlug,
  );
  const school = matchedMembership?.school ?? (await getSchoolBySlug(schoolSlug));

  if (!school) {
    notFound();
  }

  const membership = matchedMembership
    ? { ...matchedMembership, user }
    : await getMembership(user.id, school.id);

  if (!membership) {
    redirect("/");
  }

  if (!isOperationalRole(membership.role)) {
    if (isSelfServiceRole(membership.role)) {
      redirect(`/${schoolSlug}/my`);
    }
    redirect("/");
  }

  const pathname = requestHeaders.get("x-school-pathname");
  const teacherAccess = membership.role === "TEACHER"
    ? await currentTeacherAccess(school.id)
    : null;
  if (
    pathname &&
    (!isMemberSchoolPathAllowed(school, membership, pathname, schoolSlug) ||
      (membership.role === "TEACHER" &&
        !isTeacherRouteAllowed(
          teacherAccess,
          pathname.slice(`/${schoolSlug}/`.length).replace(/\/+$/, ""),
        )))
  ) {
    if(pathname===`/${schoolSlug}/dashboard`||pathname===`/${schoolSlug}/teacher/dashboard`)redirect(`/${schoolSlug}`);
    notFound();
  }

  await observeStaffSession({ ...membership, user }, sessionId, "WEB");

  return (
    <SchoolProvider
      value={{
        school,
        membership,
        user,
        role: membership.role,
        teacherAccess,
      }}
    >
      <AppShell>{children}</AppShell>
    </SchoolProvider>
  );
}
