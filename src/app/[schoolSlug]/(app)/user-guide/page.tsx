import { RoleUserGuide } from "@/features/user-guide/RoleUserGuide";
import { currentTeacherAccess, requireMembership } from "@/lib/auth";
import { workspacePages } from "@/lib/workspace-navigation";
import { resolveWorkspaceLanding } from "@/lib/navigation-access";

export default async function StaffUserGuidePage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requireMembership(schoolSlug);
  const teacherAccess = membership.role === "TEACHER" ? await currentTeacherAccess(membership.schoolId) : null;
  const landing = resolveWorkspaceLanding(membership.school, membership, teacherAccess);
  const backHref = landing ? `/${schoolSlug}/${landing}` : `/${schoolSlug}`;
  const pages = workspacePages(membership.school, membership, teacherAccess);
  const restricted = membership.school.routeAccessRestricted || membership.customPermissionsEnabled || membership.role === "TEACHER";

  return (
    <RoleUserGuide
      currentRole={membership.role}
      backHref={backHref}
      schoolSlug={schoolSlug}
      workspacePages={restricted ? pages : undefined}
    />
  );
}
