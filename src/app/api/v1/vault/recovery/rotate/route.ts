import { rotateVaultRecovery } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(await rotateVaultRecovery(
    await requireMembership(),
    request.headers.get("x-vault-device-id"),
    await request.json(),
  ), "Replacement recovery copies created."));
}
