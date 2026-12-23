import { isRouteAllowed, type RouteAccessConfig } from "../../lib/route-access.ts";
import { isMemberRouteAllowed } from "../../lib/navigation-access.ts";
import { hasModuleAccess, type StaffPermissionMembership, type StaffPermissionModule } from "../../lib/staff-permissions.ts";
import { STUDIO_CATALOG, type StudioKind } from "./studio-core.ts";

type Actor = StaffPermissionMembership & { school: RouteAccessConfig };
const modules: Record<StudioKind, StaffPermissionModule[]> = {
  attendance: ["ATTENDANCE", "STUDENTS"], fees: ["FEES", "STUDENTS"],
  academics: ["LEARNING"], admissions: ["ADMISSIONS"],
  management: ["FEES", "LEARNING", "ATTENDANCE", "ADMISSIONS", "STUDENTS"],
};
export function canUseStudio(actor: Actor, kind: StudioKind) {
  const allowed = (route: string) => isRouteAllowed(actor.school, route) && isMemberRouteAllowed(actor, route);
  return ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) &&
    hasModuleAccess(actor, "REPORTS", "VIEW") && allowed("reports") &&
    modules[kind].every(module => hasModuleAccess(actor, module, "VIEW")) &&
    (kind === "management"
      ? (["attendance", "fees", "academics", "admissions"] as const).every(k => allowed(STUDIO_CATALOG[k].source)) && allowed("management-analytics")
      : allowed(STUDIO_CATALOG[kind].source));
}
