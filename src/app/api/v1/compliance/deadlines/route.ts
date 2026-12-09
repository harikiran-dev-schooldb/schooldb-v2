import { z } from "zod";

import { createComplianceDeadline } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const schema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.enum(["UDISE", "APAAR", "ATTENDANCE", "BOARD", "OTHER"]),
  dueDate: z.string().date(),
  notes: z.string().trim().max(1000).optional(),
}).strict();

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const input = schema.parse(await request.json());
    return ApiResponse.success(await createComplianceDeadline({ actor, ...input }), "Compliance deadline created.", 201);
  });
}
