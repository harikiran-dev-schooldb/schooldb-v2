import { z } from "zod";

import { updateComplianceDeadline } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const schema = z.object({ status: z.enum(["UPCOMING", "COMPLETED", "CANCELLED"]) }).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ deadlineId: string }> },
) {
  return apiHandler(async () => {
    const [actor, { deadlineId }, input] = await Promise.all([
      requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]),
      context.params,
      request.json().then((body) => schema.parse(body)),
    ]);
    return ApiResponse.success(await updateComplianceDeadline({ actor, deadlineId, status: input.status }), "Compliance deadline updated.");
  });
}
