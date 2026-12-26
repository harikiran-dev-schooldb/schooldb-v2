import { easebuzzPaymentService } from "@/features/online-payments/services/easebuzz-payment.service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const { searchParams } = new URL(request.url);
    const schoolSlug = searchParams.get("schoolSlug")?.trim();
    if (!schoolSlug) throw new ApiError(400, "schoolSlug is required.");

    const membership = await requireRole(
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
      schoolSlug,
    );

    const transactions = await easebuzzPaymentService.listStaffTransactions(
      membership.schoolId,
    );
    return ApiResponse.success({ transactions });
  });
}
