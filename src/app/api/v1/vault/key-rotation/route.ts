import { startVaultKeyRotation, vaultKeyRotationStatus } from "@/features/privacy/vault-key-rotation.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const response = ApiResponse.success(await vaultKeyRotationStatus(await requireMembership(), request.headers.get("x-vault-device-id")));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(await startVaultKeyRotation(
    await requireMembership(),
    request.headers.get("x-vault-device-id"),
    await request.json(),
  ), "Contact Vault key rotation started.", 201));
}
