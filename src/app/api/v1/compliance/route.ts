import { z } from "zod";

import {
  getComplianceOverview,
  recordComplianceNotice,
} from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { studentContactReadRestricted } from "@/features/contact-access/enforcement";

const noticeSchema = z.object({
  enrollmentId: z.string().cuid(),
  channel: z.enum(["EMAIL", "WHATSAPP", "REGISTERED_POST", "IN_PERSON", "OTHER"]),
  deliver: z.boolean().optional().default(false),
  evidenceReference: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict();

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    return ApiResponse.success(await getComplianceOverview(actor.schoolId, await studentContactReadRestricted(actor)));
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const input = noticeSchema.parse(await request.json());
    const complianceCase = await recordComplianceNotice({ actor, ...input });
    return ApiResponse.success(
      complianceCase,
      input.deliver ? "Attendance warning processed and evidence recorded." : "Attendance warning evidence recorded.",
      201,
    );
  });
}
