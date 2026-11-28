import { navigation } from "./navigation.ts";
import { isMemberSchoolPathAllowed, type MemberRouteAccess } from "./navigation-access.ts";
import type { RouteAccessConfig } from "./route-access.ts";
import { isTeacherRouteAllowed, type TeacherAccessSettings } from "./teacher-access.ts";

export function workspacePages(school: RouteAccessConfig & {slug: string}, membership: MemberRouteAccess, teacherAccess?: TeacherAccessSettings | null) {
  return navigation.flatMap(item => item.href
    ? [{ title: item.title, href: item.href, group: "Workspace" }]
    : (item.children ?? []).map(child => ({ title: child.title, href: child.href, group: item.title }))
  ).filter(item =>
    isMemberSchoolPathAllowed(school, membership, `/${school.slug}/${item.href}`, school.slug) &&
    (membership.role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, item.href))
  );
}
