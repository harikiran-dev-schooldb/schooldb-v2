import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { fetchCashfreeRecon } from "@/features/online-payments/cashfree";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function defaultDateRange() {
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(d);
  return { startDate: fmt(start), endDate: fmt(end) };
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const { searchParams } = new URL(request.url);
    const schoolSlug = searchParams.get("schoolSlug") ?? "";
    const tenant = await requireRole(
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
      schoolSlug,
    );

    const defaults = defaultDateRange();
    const startDate = searchParams.get("startDate") || defaults.startDate;
    const endDate = searchParams.get("endDate") || defaults.endDate;

    const reconItems = await fetchCashfreeRecon({
      startDate,
      endDate,
      limit: 100,
    });

    const orderIds = reconItems
      .map((item) => item.order_id)
      .filter((id): id is string => Boolean(id));

    const localOrders = orderIds.length
      ? await prisma.cashfreePaymentOrder.findMany({
          where: {
            schoolId: tenant.schoolId,
            providerOrderId: { in: orderIds },
          },
          select: {
            providerOrderId: true,
            status: true,
            feePayment: {
              select: { id: true, receiptNo: true },
            },
            studentEnrollment: {
              select: {
                student: { select: { fullName: true, admissionNo: true } },
              },
            },
          },
        })
      : [];

    const byOrderId = new Map(localOrders.map((o) => [o.providerOrderId, o]));

    const transactions = reconItems.map((item) => {
      const local = item.order_id ? byOrderId.get(item.order_id) : undefined;
      return {
        cfPaymentId: item.cf_payment_id ? String(item.cf_payment_id) : null,
        orderId: item.order_id ?? null,
        amount: Number(item.payment_amount ?? item.order_amount ?? 0),
        status: item.payment_status ?? "UNKNOWN",
        paymentGroup: item.payment_group ?? null,
        utr: item.payment_utr ?? item.settlement_utr ?? null,
        paymentTime: item.payment_time ?? null,
        serviceCharge: Number(item.service_charge ?? 0),
        serviceTax: Number(item.service_tax ?? 0),
        localOrderStatus: local?.status ?? null,
        receiptNo: local?.feePayment?.receiptNo ?? null,
        studentName: local?.studentEnrollment.student.fullName ?? null,
        admissionNo: local?.studentEnrollment.student.admissionNo ?? null,
      };
    });

    return ApiResponse.success({
      startDate,
      endDate,
      transactions,
    });
  });
}
