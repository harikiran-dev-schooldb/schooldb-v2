import { z } from "zod";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { safeDatabaseError } from "@/lib/database-error";
import { canOwnSchoolVault } from "@/features/privacy/privacy-policy";
import { moduleVaultScope, readModuleVault, writeModuleVault, listModuleVault } from "@/features/privacy/module-vault.service";

async function handle(request: Request, write: boolean) {
  let response: Response;
  try {
    const actor = await requireMembership();
    if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Designated Principal required.");
    const deviceId = request.headers.get("x-vault-device-id");
    if (!deviceId || deviceId.length > 100) throw new ApiError(403, "Approved Principal browser required.");
    if (write) {
      const text = await request.text();
      if (text.length > 24000) throw new ApiError(413, "Encrypted record too large.");
      response = ApiResponse.success(await writeModuleVault(actor, deviceId, JSON.parse(text)));
    } else {
      const params = new URL(request.url).searchParams;
      const type = moduleVaultScope.shape.type.parse(params.get("type"));
      response = ApiResponse.success(params.has("sourceId") ? await readModuleVault(actor, deviceId, { type, sourceId: params.get("sourceId") })
        : await listModuleVault(actor, deviceId, type, z.string().max(100).parse(params.get("after") ?? "")));
    }
  } catch (error) {
    response = error instanceof ApiError ? ApiResponse.error(error.message, error.status)
      : error instanceof z.ZodError || error instanceof SyntaxError ? ApiResponse.error("Invalid encrypted contact request.", 400)
        : safeDatabaseError(error)?.status === 409 ? ApiResponse.error("Vault state changed. Lock and reload before retrying.", 409)
          : ApiResponse.error("Encrypted contact operation unavailable.", 503);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export async function GET(request: Request) { return handle(request, false); }
export async function PUT(request: Request) { return handle(request, true); }
