import { cancelVaultKeyRotation } from "@/features/privacy/vault-key-rotation.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(await cancelVaultKeyRotation(
    await requireMembership(),
    request.headers.get("x-vault-device-id"),
    await request.json(),
  ), "Pending Contact Vault key rotation cancelled."));
}
