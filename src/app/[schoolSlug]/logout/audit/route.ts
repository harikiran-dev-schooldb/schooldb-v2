import { requireMembership } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { AUDIT_STAFF_ROLES } from "@/lib/audit-filters";
import { ApiError } from "@/lib/errors";

export async function POST(request: Request, { params }: { params: Promise<{ schoolSlug: string }> }) {
  return apiHandler(async () => {
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) throw new ApiError(403, "Same-origin request required.");
    const { schoolSlug } = await params;
    const actor = await requireMembership(schoolSlug);
    if (AUDIT_STAFF_ROLES.some(role => role === actor.role)) {
      await recordAuditLog({ actor, module: "SYSTEM", action: "SIGN_OUT_REQUESTED", entityType: "AUTHENTICATED_SESSION", summary: "Web sign-out requested." });
    }
    return new Response(null, { status: 204 });
  });
}
