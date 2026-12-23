import { z } from "zod";
import { apiHandler } from "@/lib/api";
import {
  requireTeacherAttendanceSession,
  requireTeacherFeatureAccess,
} from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { requestAttendanceUnlock } from "@/features/attendance/services/attendance-unlock-requests";

const bodySchema = z.object({
  note: z.string().trim().min(5, "Please explain why this register needs updating.").max(500),
});

type Props = {
  params: Promise<{ id: string }>;
};

export async function POST(req: Request, { params }: Props) {
  return apiHandler(async () => {
    const { id } = await params;
    const tenant = await requireTeacherAttendanceSession(id);
    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("ATTENDANCE");
    }

    const body = bodySchema.parse(await req.json().catch(() => ({})));
    const result = await requestAttendanceUnlock(tenant, id, body.note);
    return ApiResponse.success(
      result,
      "Unlock request sent to the Principal for approval.",
      201,
    );
  });
}
