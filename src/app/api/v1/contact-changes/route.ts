import { z } from "zod";

import { approveContactChange, contactChangeBootstrap, createContactChangeRequests, pendingContactChanges, rejectContactChange } from "@/features/contact-access/change.service";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("approve"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("reject"), input: z.unknown() }).strict(),
]);
function noStore(response: Response) { response.headers.set("Cache-Control", "private, no-store, max-age=0"); return response; }
function failure(error: unknown) {
  if (error instanceof ApiError) return noStore(ApiResponse.error(error.message, error.status));
  if (error instanceof z.ZodError || error instanceof SyntaxError) return noStore(ApiResponse.error("Invalid protected contact change request.", 400));
  return noStore(ApiResponse.error("Protected contact change could not be completed.", 503));
}
export async function GET(request: Request) {
  try {
    const studentId = new URL(request.url).searchParams.get("studentId");
    return noStore(ApiResponse.success(studentId ? await contactChangeBootstrap(studentId) : await pendingContactChanges(request.headers.get("x-vault-device-id"))));
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const body = actionSchema.parse(await request.json());
    const deviceId = request.headers.get("x-vault-device-id");
    const result = body.action === "request" ? await createContactChangeRequests(body.input)
      : body.action === "approve" ? await approveContactChange(deviceId, body.input)
        : await rejectContactChange(deviceId, body.input);
    return noStore(ApiResponse.success(result));
  } catch (error) { return failure(error); }
}
