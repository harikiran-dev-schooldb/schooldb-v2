import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";
import { isRouteAllowed } from "../../lib/route-access.ts";
import { ApiError } from "../../lib/errors.ts";

type ExportActor = Parameters<typeof resolveEffectivePermissions>[0] & { isActive: boolean };
export function assertExportAccess(actor: ExportActor, financial = true) {
  const effective = resolveEffectivePermissions(actor);
  if (!actor.isActive || !["SCHOOL_ADMIN", "SUPER_ADMIN"].includes(actor.role) || effective.dataScope.level !== "SCHOOL" ||
    !isRouteAllowed(actor.school, "reports") || !effective.actionPermissions.includes("REPORTS:EXPORT") ||
    (financial && !effective.actionPermissions.includes("FEES:EXPORT"))) throw new ApiError(403, "Current report export authorization required.");
}
