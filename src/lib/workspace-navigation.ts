import { navigation } from "./navigation";
import { isMemberSchoolPathAllowed, type MemberRouteAccess } from "./navigation-access";
import type { RouteAccessConfig } from "./route-access";
import { isTeacherRouteAllowed, type TeacherAccessSettings } from "./teacher-access";

export function workspacePages(school: RouteAccessConfig & {slug: string}, membership: MemberRouteAccess, teacherAccess?: TeacherAccessSettings | null) {
  return navigation.flatMap(item => item.href
    ? [{ title: item.title, href: item.href, group: "Workspace" }]
    : (item.children ?? []).map(child => ({ title: child.title, href: child.href, group: item.title }))
  ).filter(item =>
    isMemberSchoolPathAllowed(school, membership, `/${school.slug}/${item.href}`, school.slug) &&
    (membership.role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, item.href))
  );
}
