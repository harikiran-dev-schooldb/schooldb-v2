import { recoverVaultDevice } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(
    await recoverVaultDevice(await requireMembership(), await request.json()),
    "Vault access recovered. Save and verify both replacement recovery copies.",
    201,
  ));
}
