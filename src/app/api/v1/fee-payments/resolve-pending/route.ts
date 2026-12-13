import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { resolvePendingFeePayment } from "@/features/fee-payments/repositories/fee-payment.repository";

export async function POST(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "RECEPTIONIST"]);
    const result = await resolvePendingFeePayment(tenant.schoolId, tenant.userId, request.headers.get("Idempotency-Key") ?? "");
    return ApiResponse.success(result);
  });
}
