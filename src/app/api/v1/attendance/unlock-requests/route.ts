import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { canUnlockAttendance } from "@/features/attendance/policy";
import { listAttendanceUnlockRequests } from "@/features/attendance/services/attendance-unlock-requests";

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireTenant();
    if (!canUnlockAttendance(tenant.role, tenant.designation)) {
      throw new ApiError(403, "Only a Super Admin or Principal can view unlock approval requests.");
    }

    const status = new URL(req.url).searchParams.get("status") ?? undefined;
    const items = await listAttendanceUnlockRequests(tenant.schoolId, status);
    return ApiResponse.success({ data: items });
  });
}
