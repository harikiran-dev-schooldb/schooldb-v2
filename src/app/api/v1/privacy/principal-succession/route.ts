import { z } from "zod";

import { requestSuccessionDevice, transferPrincipalVaultOwnership } from "@/features/privacy/principal-succession.service";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request-device"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("transfer"), input: z.unknown() }).strict(),
]);

export async function POST(request: Request) {
  try {
    const body = actionSchema.parse(await request.json());
    const result = body.action === "request-device"
      ? await requestSuccessionDevice(body.input)
      : await transferPrincipalVaultOwnership(request.headers.get("x-vault-device-id"), body.input);
    return ApiResponse.success(result, body.action === "request-device" ? "Succession device requested." : "Principal Vault ownership transferred.");
  } catch (error) {
    if (error instanceof ApiError) return ApiResponse.error(error.message, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError) return ApiResponse.error("Invalid Principal succession request.", 400);
    return ApiResponse.error("Principal succession could not be completed.", 503);
  }
}
