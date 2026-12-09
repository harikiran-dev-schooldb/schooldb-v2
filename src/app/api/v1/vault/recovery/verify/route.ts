import { verifyRecoveryEnvelope } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

export async function POST(request: Request) {
  return apiHandler(async () => ApiResponse.success(await verifyRecoveryEnvelope(await requireMembership(), await request.json()), "Recovery arrangement verified."));
}
