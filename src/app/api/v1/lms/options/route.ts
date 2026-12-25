import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { lmsService } from "@/features/lms/services/lms.service";

export async function GET() {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const options = await lmsService.getOptions(tenant.schoolId);
    return ApiResponse.success(options);
  });
}
