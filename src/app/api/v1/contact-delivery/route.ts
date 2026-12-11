import { z } from "zod";

import { consumeEncryptedContactDelivery, pendingEncryptedContactDeliveries, requestEncryptedContactDelivery, submitEncryptedContactDelivery } from "@/features/contact-access/delivery.service";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), input: z.unknown() }).strict(),
  z.object({ action: z.literal("deliver"), input: z.unknown() }).strict(),
]);

function noStore(response: Response) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

function failure(error: unknown) {
  if (error instanceof ApiError) return noStore(ApiResponse.error(error.message, error.status));
  if (error instanceof z.ZodError || error instanceof SyntaxError) return noStore(ApiResponse.error("Invalid encrypted contact delivery request.", 400));
  return noStore(ApiResponse.error("Encrypted contact delivery could not be completed.", 503));
}

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    return noStore(ApiResponse.success(id ? await consumeEncryptedContactDelivery(id) : await pendingEncryptedContactDeliveries(request.headers.get("x-vault-device-id"))));
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    const body = actionSchema.parse(await request.json());
    const result = body.action === "request"
      ? await requestEncryptedContactDelivery(body.input)
      : await submitEncryptedContactDelivery(request.headers.get("x-vault-device-id"), body.input);
    return noStore(ApiResponse.success(result));
  } catch (error) { return failure(error); }
}
