import { vaultRecoveryOptions } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET() {
  return apiHandler(async () => {
    const response = ApiResponse.success(await vaultRecoveryOptions(await requireMembership()));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}
