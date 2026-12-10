import { z } from "zod";

import { emergencyRevokeStaffAccess } from "@/features/privacy/emergency-access.service";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    return ApiResponse.success(
      await emergencyRevokeStaffAccess(await request.json()),
      "Emergency staff access revocation completed.",
    );
  } catch (error) {
    if (error instanceof ApiError) return ApiResponse.error(error.message, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError) return ApiResponse.error("A staff member and reason are required.", 400);
    return ApiResponse.error("Emergency revocation could not be completed.", 503);
  }
}
