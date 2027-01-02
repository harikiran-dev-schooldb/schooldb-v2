import { Prisma } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";

export async function reversePaymentInTransaction(
  tx: Prisma.TransactionClient, schoolId: string, paymentId: string,
  reason: string, actorUserId: string, targetStatus: "VOID" | "REFUNDED",
) {
  const payment = await tx.feePayment.findFirst({
    where: {
      id: paymentId,
      schoolId,
      studentEnrollment: { schoolId, academicYear: { schoolId }, student: { schoolId }, class: { schoolId }, section: { class: { schoolId } } },
    },
    include: {
      allocations: {
        include: {
          studentFeeInstallment: { include: { studentFeeItem: { include: { studentFee: true } } } },
        },
      },
    },
  });

  if (!payment) {
    throw new ApiError(404, "Payment not found.");
  }

  if (payment.status === "VOID" || payment.status === "REFUNDED") {
    if (targetStatus === "REFUNDED" && payment.status === "REFUNDED") return payment;
    throw new ApiError(409, "This payment has already been reversed.");
  }

  if (payment.status !== "SUCCESS") {
    throw new ApiError(409, "Only successful payments can be reversed.");
  }

  const allocated = payment.allocations.reduce((total, entry) => total.plus(entry.amount), new Prisma.Decimal(0));
  if (!allocated.equals(payment.amount) || !allocated.isPositive()) throw new ApiError(409, "Payment allocations require review.");
  for (const allocation of payment.allocations) {
    if (!allocation.amount.isPositive()) throw new ApiError(409, "Payment allocation requires review.");
    const installment = allocation.studentFeeInstallment;
    if (installment.studentFeeItem.studentFee.schoolId !== schoolId || installment.studentFeeItem.studentFee.studentEnrollmentId !== payment.studentEnrollmentId) throw new ApiError(409, "Payment allocation requires review.");
    const newPaidAmount = new Prisma.Decimal(installment.paidAmount).minus(allocation.amount);
    if (newPaidAmount.isNegative()) throw new ApiError(409, "Payment balance requires review.");
    const payableAmount = new Prisma.Decimal(installment.payableAmount);
    const status =
      newPaidAmount.lessThanOrEqualTo(0)
        ? "PENDING"
        : newPaidAmount.lessThan(payableAmount)
          ? "PARTIAL"
          : "PAID";

    await tx.studentFeeInstallment.update({
      where: { id: installment.id },
      data: {
        paidAmount: newPaidAmount,
        status,
      },
    });
  }

  return tx.feePayment.update({
    where: { id: payment.id },
    data: {
      status: targetStatus,
      voidReason: reason,
      voidedAt: new Date(),
      voidedBy: actorUserId,
    },
  });
}
