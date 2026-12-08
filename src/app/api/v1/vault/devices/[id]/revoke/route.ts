import { revokeVaultDevice } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => ApiResponse.success(await revokeVaultDevice(await requireMembership(), (await params).id), "Vault device revoked."));
}
