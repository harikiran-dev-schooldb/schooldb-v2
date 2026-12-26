import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { mapWithConcurrency } from "@/features/notifications/batch";
import {
  getCashfreeOrderPayments,
  getCashfreeOrderSettlement,
  getCashfreeProviderOrder,
} from "@/features/online-payments/cashfree";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function defaultDateRange() {
  const end = new Date();
  const start = new Date(end.getTime() - 15 * 24 * 60 * 60 * 1000);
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

    const startBound = new Date(`${startDate}T00:00:00.000Z`);
    const endBound = new Date(`${endDate}T23:59:59.999Z`);

    const localOrders = await prisma.cashfreePaymentOrder.findMany({
      where: {
        schoolId: tenant.schoolId,
        createdAt: { gte: startBound, lte: endBound },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 25,
      select: {
        providerOrderId: true,
        providerPaymentId: true,
        amount: true,
        status: true,
        createdAt: true,
        feePayment: {
          select: { id: true, receiptNo: true },
        },
        studentEnrollment: {
          select: {
            student: { select: { fullName: true, admissionNo: true } },
          },
        },
      },
    });

    const transactions = await mapWithConcurrency(
      localOrders,
      5,
      async (order) => {
        if (order.status === "EXPIRED") {
          return {
            cfPaymentId: order.providerPaymentId,
            orderId: order.providerOrderId,
            amount: Number(order.amount),
            status: order.status,
            paymentGroup: null,
            utr: null,
            paymentTime: order.createdAt.toISOString(),
            settledAt: null,
            settlementUtr: null,
            settledAmount: null,
            serviceCharge: 0,
            serviceTax: 0,
            localOrderStatus: order.status,
            receiptNo: order.feePayment?.receiptNo ?? null,
            studentName: order.studentEnrollment.student.fullName ?? null,
            admissionNo: order.studentEnrollment.student.admissionNo ?? null,
          };
        }

        const [cfOrder, cfPayments] = await Promise.all([
          getCashfreeProviderOrder(order.providerOrderId).catch(() => null),
          getCashfreeOrderPayments(order.providerOrderId).catch(() => []),
        ]);

        const primaryPayment =
          cfPayments.find((p) => p.payment_status === "SUCCESS") ??
          cfPayments[0] ??
          null;

        const settlementRaw =
          primaryPayment?.payment_status === "SUCCESS"
            ? await getCashfreeOrderSettlement(order.providerOrderId).catch(
                () => null,
              )
            : null;
        const settlement = Array.isArray(settlementRaw)
          ? settlementRaw[0] ?? null
          : settlementRaw;

        return {
          cfPaymentId: primaryPayment?.cf_payment_id
            ? String(primaryPayment.cf_payment_id)
            : order.providerPaymentId,
          orderId: order.providerOrderId,
          amount: Number(
            primaryPayment?.payment_amount ??
              cfOrder?.order_amount ??
              order.amount,
          ),
          status:
            primaryPayment?.payment_status ??
            cfOrder?.order_status ??
            order.status,
          paymentGroup: primaryPayment?.payment_group ?? null,
          utr: primaryPayment?.bank_reference ?? null,
          paymentTime:
            primaryPayment?.payment_completion_time ??
            primaryPayment?.payment_time ??
            order.createdAt.toISOString(),
          settledAt:
            settlement?.transfer_time ?? settlement?.settlement_date ?? null,
          settlementUtr: settlement?.settlement_utr ?? null,
          settledAmount:
            settlement?.amount_settled !== undefined
              ? Number(settlement.amount_settled)
              : null,
          serviceCharge: Number(settlement?.service_charge ?? 0),
          serviceTax: Number(settlement?.service_tax ?? 0),
          localOrderStatus: order.status,
          receiptNo: order.feePayment?.receiptNo ?? null,
          studentName: order.studentEnrollment.student.fullName ?? null,
          admissionNo: order.studentEnrollment.student.admissionNo ?? null,
        };
      },
    );

    return ApiResponse.success({
      startDate,
      endDate,
      transactions,
    });
  });
}
