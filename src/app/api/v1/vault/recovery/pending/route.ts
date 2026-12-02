import { pendingVaultRecoveryOptions } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET(request: Request) {
  const response = await apiHandler(async () => ApiResponse.success(await pendingVaultRecoveryOptions(
    await requireMembership(), request.headers.get("x-vault-device-id"),
  )));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
