import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isRouteAllowed, isAdmissionsOnlySchool } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess } from "@/lib/staff-permissions";

export async function requireAutomationAccess(write = false, schoolSlug?: string) {
  const actor = await requireRole(["SUPER_ADMIN","SCHOOL_ADMIN"],schoolSlug);
  if (!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role) || isAdmissionsOnlySchool(actor.school) ||
      !isRouteAllowed(actor.school,"automations") || !isMemberRouteAllowed(actor,"automations") ||
      !hasModuleAccess(actor,"COMMUNICATION",write ? "MANAGE" : "VIEW")) {
    throw new ApiError(403,"Automation administrator access required.");
  }
  return actor;
}
