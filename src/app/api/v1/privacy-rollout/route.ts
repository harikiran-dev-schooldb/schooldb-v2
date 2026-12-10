import { z } from "zod";

import { privacyRolloutSnapshot, transitionPrivacyRollout } from "@/features/privacy/privacy-rollout.service";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";

function noStore(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function failure(error: unknown) {
  if (error instanceof ApiError) return noStore(ApiResponse.error(error.message, error.status));
  if (error instanceof z.ZodError || error instanceof SyntaxError) return noStore(ApiResponse.error("Invalid privacy rollout request.", 400));
  return noStore(ApiResponse.error("Privacy rollout could not be completed.", 503));
}

export async function GET() {
  try { return noStore(ApiResponse.success(await privacyRolloutSnapshot(await requireMembership()))); }
  catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try { return noStore(ApiResponse.success(await transitionPrivacyRollout(await requireMembership(), await request.json()))); }
  catch (error) { return failure(error); }
}
