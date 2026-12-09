import { z } from "zod";

import { updateApaarWorkflow } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const schema = z.object({
  status: z.enum(["NOT_SUBMITTED", "SUBMITTED", "GENERATED", "REJECTED"]),
  submissionReference: z.string().trim().max(500).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
  apaarId: z.string().trim().regex(/^\d{12}$/, "APAAR ID must contain exactly 12 digits.").optional(),
}).strict();

export async function PUT(
  request: Request,
  context: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const [actor, { studentId }, input] = await Promise.all([
      requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]),
      context.params,
      request.json().then((body) => schema.parse(body)),
    ]);
    return ApiResponse.success(
      await updateApaarWorkflow({ actor, studentId, ...input }),
      "APAAR workflow updated.",
    );
  });
}
