import { pendingVaultRecoveryOptions, regeneratePendingVaultRecovery } from "@/features/privacy/vault.service";
import { apiErrorResponse, apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET(request: Request) {
  const response = await apiHandler(async () => ApiResponse.success(await pendingVaultRecoveryOptions(
    await requireMembership(), request.headers.get("x-vault-device-id"),
  )));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  let response: Response;
  try {
    response = ApiResponse.success(await regeneratePendingVaultRecovery(
      await requireMembership(), request.headers.get("x-vault-device-id"), await request.json(),
    ), "Pending recovery copies replaced. Contact Vault activated.");
  } catch (error) {
    // Never log recovery request bodies, proofs, or encrypted key envelopes.
    response = apiErrorResponse(error, "Could not regenerate pending recovery copies.");
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
