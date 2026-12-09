import { confirmVaultRotationBatch, stageVaultKeyRotation, vaultKeyRotationBatch } from "@/features/privacy/vault-key-rotation.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const response = ApiResponse.success(await vaultKeyRotationBatch(await requireMembership(), request.headers.get("x-vault-device-id")));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireMembership();
    const deviceId = request.headers.get("x-vault-device-id");
    const body = await request.json();
    const response = ApiResponse.success(body?.action === "confirm"
      ? await confirmVaultRotationBatch(actor, deviceId, body)
      : await stageVaultKeyRotation(actor, deviceId, body));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  });
}
