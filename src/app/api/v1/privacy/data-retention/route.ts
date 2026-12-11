import { z } from "zod";

import { dataRetentionSnapshot, updateDataRetentionPolicy } from "@/features/privacy/data-retention.service";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

function failure(error: unknown) {
  if (error instanceof ApiError) return ApiResponse.error(error.message, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError) return ApiResponse.error("Invalid retention policy.", 400);
  return ApiResponse.error("Retention policy is temporarily unavailable.", 503);
}

export async function GET() {
  try { return ApiResponse.success(await dataRetentionSnapshot()); }
  catch (error) { return failure(error); }
}

export async function PATCH(request: Request) {
  try { return ApiResponse.success(await updateDataRetentionPolicy(await request.json()), "Retention policy updated."); }
  catch (error) { return failure(error); }
}
