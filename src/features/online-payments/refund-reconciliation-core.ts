import type { Prisma } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { reversePaymentInTransaction } from "../fee-payments/reversal-core.ts";

function refundStatus(value: string) {
  if (value === "SUCCESS") return "SUCCESS" as const;
  if (value === "CANCELLED") return "CANCELLED" as const;
  if (value === "FAILED") return "FAILED" as const;
  return "PENDING" as const;
}

export async function reconcileRefundInTransaction(tx: Prisma.TransactionClient,
  order: { id: string; schoolId: string; feePaymentId: string | null },
  provider: { refund_id: string; refund_status: string; cf_refund_id?: string; status_description?: string; refund_arn?: string; processed_at?: string; refund_amount?: number },
) {

  const current = await tx.cashfreeRefund.findFirst({ where: {
    providerRefundId: provider.refund_id, schoolId: order.schoolId, orderId: order.id,
  } });
  if (!current) throw new ApiError(404, "Local refund record not found.");
  if (current.feePaymentId !== order.feePaymentId || (provider.refund_amount !== undefined && !current.amount.equals(provider.refund_amount))) throw new ApiError(409, "Provider refund requires review.");
  // A delayed PENDING/FAILED response must never downgrade a confirmed refund.
  const status = current.status === "SUCCESS" ? "SUCCESS" : refundStatus(provider.refund_status);
  const refund = await tx.cashfreeRefund.update({ where: { id: current.id }, data: {
    status, cashfreeRefundId: provider.cf_refund_id || undefined,
    statusDescription: provider.status_description?.slice(0, 500) || null,
    refundArn: provider.refund_arn || null,
    processedAt: provider.processed_at ? new Date(provider.processed_at) : status === "SUCCESS" ? current.processedAt ?? new Date() : null,
    lastReconciledAt: new Date(),
  } });
  if (status === "SUCCESS") {
    const payment = await tx.feePayment.findFirst({ where: { id: current.feePaymentId, schoolId: order.schoolId, studentEnrollment: { schoolId: order.schoolId, academicYear: { schoolId: order.schoolId }, student: { schoolId: order.schoolId }, class: { schoolId: order.schoolId }, section: { class: { schoolId: order.schoolId } } } }, include: { studentEnrollment: true } });
    if (!payment) throw new ApiError(409, "Refund payment requires review.");
    if (payment.status === "SUCCESS") {
      await reversePaymentInTransaction(tx, order.schoolId, payment.id, refund.reason, refund.initiatedByUserId, "REFUNDED");
      await tx.studentActivity.create({ data: {
        schoolId: order.schoolId, studentId: payment.studentEnrollment.studentId,
        enrollmentId: payment.studentEnrollmentId, performedByUserId: refund.initiatedByUserId,
        type: "FEE_PAYMENT_REFUNDED", title: "Online fee payment refunded",
        description: `${payment.receiptNo}: ${refund.reason}`, sourceType: "CASHFREE_REFUND", sourceId: refund.id,
        metadata: { refundId: refund.providerRefundId, approvalRequestId: refund.approvalRequestId },
      } });
      await tx.auditLog.create({ data: {
        schoolId: order.schoolId, actorUserId: null, actorName: "Payment reconciliation", actorRole: "SYSTEM",
        module: "FEES", action: "REFUND_CONFIRMED", entityType: "CASHFREE_REFUND", entityId: refund.id,
        summary: "Provider-confirmed refund applied to the fee ledger.", metadata: { approvalRequestId: refund.approvalRequestId },
      } });
    } else if (payment.status !== "REFUNDED") throw new ApiError(409, "Refund payment status requires review.");
  }
  return refund;
}
