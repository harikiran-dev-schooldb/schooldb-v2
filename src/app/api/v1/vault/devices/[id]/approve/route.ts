import { approveVaultDevice } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => ApiResponse.success(await approveVaultDevice(
    await requireMembership(),
    request.headers.get("x-vault-device-id"),
    (await context.params).id,
    await request.json(),
  ), "Vault device approved."));
}
