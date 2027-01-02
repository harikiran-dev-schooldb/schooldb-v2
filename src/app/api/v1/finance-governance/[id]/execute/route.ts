import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { cashfreePaymentService } from "@/features/online-payments/services/cashfree-payment.service";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"]);
    const { id } = await params;
    const refund = await cashfreePaymentService.initiateRefund(actor, id);
    return ApiResponse.success({ refundId: refund.id, refundStatus: refund.status }, "Refund submitted. Ledger changes only after provider confirmation.");
  });
}
