import { z } from "zod";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { safeDatabaseError } from "@/lib/database-error";
import { canOwnSchoolVault } from "@/features/privacy/privacy-policy";
import { contactBackfillInput, contactBackfillType } from "@/features/privacy/contact-backfill-core";
import { contactBackfillPage, writeContactBackfill } from "@/features/privacy/contact-backfill.service";

async function handle(request: Request, write: boolean) {
  let response: Response;
  try {
    const actor = await requireMembership();
    if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Designated Principal required.");
    const deviceId = request.headers.get("x-vault-device-id");
    if (!deviceId || deviceId.length > 100) throw new ApiError(403, "Approved Principal browser required.");
    if (write) {
      const text = await request.text();
      if (text.length > 24000) throw new ApiError(413, "Migration record too large. Original retained.");
      response = ApiResponse.success(await writeContactBackfill(actor, deviceId, contactBackfillInput.parse(JSON.parse(text))));
    } else {
      const params = new URL(request.url).searchParams;
      const type = contactBackfillType.parse(params.get("type"));
      const after = z.string().max(100).parse(params.get("after") ?? "");
      const sourceId = z.string().min(1).max(100).optional().parse(params.get("sourceId") ?? undefined);
      response = ApiResponse.success(await contactBackfillPage(actor, deviceId, type, after, sourceId));
    }
  } catch (error) {
    // Never log raw errors: selected source rows may contain contact values.
    response = error instanceof ApiError ? ApiResponse.error(error.message, error.status)
      : error instanceof z.ZodError || error instanceof SyntaxError ? ApiResponse.error("Invalid contact migration request.", 400)
      : safeDatabaseError(error)?.status === 409 ? ApiResponse.error("Record or Vault state changed. Resume to reconcile; originals retained.", 409)
      : ApiResponse.error("Migration paused. Originals retained; resume after checking your connection.", 503);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export async function GET(request: Request) { return handle(request, false); }
export async function POST(request: Request) { return handle(request, true); }
