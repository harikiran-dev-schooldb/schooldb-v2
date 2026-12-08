import { z } from "zod";

import { saveUdiseCode } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

const schema = z.object({ udiseCode: z.string().regex(/^\d{11}$/, "UDISE+ code must have exactly 11 digits.") }).strict();

export async function PUT(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const input = schema.parse(await request.json());
    return ApiResponse.success(await saveUdiseCode({ actor, ...input }), "UDISE+ code saved.");
  });
}
