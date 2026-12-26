import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { virtualAccountService } from "@/features/online-payments/services/virtual-account.service";

type Context = { params: Promise<{ studentId: string }> };

export async function GET(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    const schoolSlug = new URL(req.url).searchParams.get("schoolSlug") ?? undefined;
    const { membership } = await requireStudentAccess(schoolSlug, studentId);

    const account = await virtualAccountService.getOrProvisionStudentVirtualAccount(
      membership.schoolId,
      studentId,
    );

    return ApiResponse.success(account);
  });
}
