import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
import type { StudioKind } from "./studio-core";
import { canUseStudio } from "./studio-policy";
export { canUseStudio } from "./studio-policy";

export type StudioActor = Awaited<ReturnType<typeof requireRole>>;
export function assertStudioAccess(actor: StudioActor, kind: StudioKind) {
  if (!canUseStudio(actor, kind)) throw new ApiError(403, "This report is not enabled for your school or account.");
}
export async function requireStudioActor(slug: string, kind: StudioKind) {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
  assertStudioAccess(actor, kind);
  return actor;
}
export function assertStudioReviewAccess(actor: StudioActor) {
  if (!hasModuleAccess(actor, "SUPPORT", "MANAGE") || !isRouteAllowed(actor.school, "strategic-workflows") || !isMemberRouteAllowed(actor, "strategic-workflows")) throw new ApiError(403, "Report review workflows are not enabled for this account.");
}
