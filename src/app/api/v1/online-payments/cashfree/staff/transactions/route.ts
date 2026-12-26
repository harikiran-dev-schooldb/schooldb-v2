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
      .map((item) => item.order_details?.order_id ?? item.order_id)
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
      const orderId = item.order_details?.order_id ?? item.order_id ?? null;
      const cfPaymentIdRaw =
        item.payment_details?.cf_payment_id ?? item.cf_payment_id;
      const local = orderId ? byOrderId.get(orderId) : undefined;
      return {
        cfPaymentId: cfPaymentIdRaw ? String(cfPaymentIdRaw) : null,
        orderId,
        amount: Number(
          item.payment_details?.payment_amount ??
            item.event_details?.event_amount ??
            item.order_details?.order_amount ??
            item.payment_amount ??
            item.order_amount ??
            0,
        ),
        status:
          item.event_details?.event_status ??
          item.payment_status ??
          item.event_details?.event_type ??
          "UNKNOWN",
        paymentGroup:
          item.payment_details?.payment_group ??
          item.payment_group ??
          item.event_details?.event_type ??
          null,
        utr:
          item.payment_details?.bank_reference ??
          item.settlement_details?.settlement_utr ??
          item.payment_utr ??
          item.settlement_utr ??
          null,
        paymentTime: item.event_details?.event_time ?? item.payment_time ?? null,
        serviceCharge: Number(
          item.payment_details?.payment_service_charge ??
            item.settlement_details?.service_charge ??
            item.service_charge ??
            0,
        ),
        serviceTax: Number(
          item.payment_details?.payment_service_tax ??
            item.settlement_details?.service_tax ??
            item.service_tax ??
            0,
        ),
        localOrderStatus: local?.status ?? null,
        receiptNo: local?.feePayment?.receiptNo ?? null,
        studentName:
          local?.studentEnrollment.student.fullName ??
          item.customer_details?.customer_name ??
          null,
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
