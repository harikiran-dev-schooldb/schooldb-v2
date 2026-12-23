import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { decideAttendanceUnlockRequest } from "@/features/attendance/services/attendance-unlock-requests";

const bodySchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(500).optional(),
});

type Props = {
  params: Promise<{ id: string }>;
};

export async function POST(req: Request, { params }: Props) {
  return apiHandler(async () => {
    const tenant = await requireTenant();
    const { id } = await params;
    const body = bodySchema.parse(await req.json().catch(() => ({})));
    const result = await decideAttendanceUnlockRequest(
      tenant,
      id,
      body.decision,
      body.note,
    );
    return ApiResponse.success(
      result,
      body.decision === "APPROVED"
        ? "Request approved and attendance unlocked."
        : "Unlock request rejected.",
    );
  });
}
