import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { getCommunicationAnalytics } from "@/features/communication/analytics";
import { hasCommunicationPermission } from "@/features/communication/permissions";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATION_ANALYTICS")) {
      throw new ApiError(403, "Communication analytics permission required.");
    }
    return ApiResponse.success(await getCommunicationAnalytics(actor.schoolId));
  });
}
