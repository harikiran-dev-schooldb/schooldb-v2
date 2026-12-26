import { z } from "zod";

import { easebuzzPaymentService } from "@/features/online-payments/services/easebuzz-payment.service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const verifySchema = z.object({
  schoolSlug: z.string().trim().min(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  return apiHandler(async () => {
    const input = await validateBody(request, verifySchema);
    const { orderId } = await params;
    const membership = await requireRole(
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
      input.schoolSlug,
    );

    const localOrder = await prisma.cashfreePaymentOrder.findFirst({
      where: {
        providerOrderId: orderId,
        gateway: "EASEBUZZ",
        schoolId: membership.schoolId,
      },
      select: { id: true },
    });
    if (!localOrder) throw new ApiError(404, "Payment order not found.");

    const order = await easebuzzPaymentService.verifyAndSettle(orderId);
    return ApiResponse.success({
      orderId: order.providerOrderId,
      status: order.status,
      feePaymentId: order.feePaymentId,
      amount: Number(order.amount),
    });
  });
}
