import { z } from "zod";

import { updateApaarConsent } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const schema = z.object({
  studentId: z.string().cuid(),
  status: z.enum(["PENDING", "RECEIVED", "DECLINED", "NOT_REQUIRED"]),
  evidenceReference: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict();

export async function PUT(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const input = schema.parse(await request.json());
    return ApiResponse.success(await updateApaarConsent({ actor, ...input }), "APAAR consent updated.");
  });
}
