import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy";
import { vaultSnapshot } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireMembership();
    if (!canManageSchoolPrivacy(actor)) throw new ApiError(403, "Only the Principal can view vault administration.");
    return ApiResponse.success(await vaultSnapshot(actor.schoolId, actor.userId));
  });
}
