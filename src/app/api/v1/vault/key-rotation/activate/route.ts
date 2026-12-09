import { activateVaultKeyRotation } from "@/features/privacy/vault-key-rotation.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(await activateVaultKeyRotation(
    await requireMembership(),
    request.headers.get("x-vault-device-id"),
    await request.json(),
  ), "New Contact Vault key activated."));
}
