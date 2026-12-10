import { z } from "zod";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { contactAccessWorkspace, requestContactAccess, approveContactAccess, rejectContactAccess, revokeContactAccess, setStaffContactAccess, revealLegacyContact, updateContactAlertSettings } from "@/features/contact-access/service";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("approve"), id: z.string().min(1).max(128), input: z.unknown() }).strict(),
  z.object({ action: z.literal("reject"), id: z.string().min(1).max(128) }).strict(),
  z.object({ action: z.literal("revoke"), id: z.string().min(1).max(128) }).strict(),
  z.object({ action: z.literal("staff-access"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("reveal"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("alert-settings"), input: z.unknown() }).strict(),
]);
function failure(error: unknown) {
  // Never print arbitrary request payloads or database exceptions: they could
  // include personal details. Known validation messages are deliberately generic.
  if (error instanceof ApiError) return ApiResponse.error(error.message, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError) return ApiResponse.error("Invalid contact access request.", 400);
  return ApiResponse.error("Contact access could not be completed.", 503);
}
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  try { return ApiResponse.success(await contactAccessWorkspace({ page: query.get("staffPage") ?? undefined, search: query.get("staffSearch") ?? undefined })); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const body = actionSchema.parse(await request.json());
    switch (body.action) {
      case "request": return ApiResponse.success(await requestContactAccess(body.input), "Request submitted.", 201);
      case "approve": return ApiResponse.success(await approveContactAccess(body.id, body.input));
      case "reject": return ApiResponse.success(await rejectContactAccess(body.id));
      case "revoke": return ApiResponse.success(await revokeContactAccess(body.id));
      case "staff-access": return ApiResponse.success(await setStaffContactAccess(body.input));
      case "reveal": return ApiResponse.success(await revealLegacyContact(body.input));
      case "alert-settings": return ApiResponse.success(await updateContactAlertSettings(body.input));
    }
  } catch (error) { return failure(error); }
}
