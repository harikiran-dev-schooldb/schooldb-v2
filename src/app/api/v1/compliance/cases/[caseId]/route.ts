import { z } from "zod";

import { updateComplianceCase } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const updateSchema = z.object({
  status: z.enum(["OPEN", "ACKNOWLEDGED", "RESOLVED"]),
}).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ caseId: string }> },
) {
  return apiHandler(async () => {
    const [actor, { caseId }, input] = await Promise.all([
      requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]),
      context.params,
      request.json().then((body) => updateSchema.parse(body)),
    ]);
    return ApiResponse.success(
      await updateComplianceCase({ actor, caseId, status: input.status }),
      "Compliance case updated.",
    );
  });
}
