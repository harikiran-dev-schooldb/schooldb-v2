import { createHash, randomBytes } from "node:crypto";
import { ApiError } from "@/lib/errors";
import { paymentPayloadIdentity, isPaymentRequestKey } from "../payment-request-identity";

import { Prisma } from "@/generated/prisma/client";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { findInstallmentSequenceViolation } from "../installment-sequence";
import { validatePartialTermPaymentPolicy } from "../partial-payment-policy";
import type { FeePaymentInput } from "../schemas/fee-payment.schema";

const paymentInclude = {
      allocations: {
        include: {
          studentFeeInstallment: {
            include: {
              studentFeeItem: {
                include: {
                  feeCategory: true,
                },
              },
            },
          },
        },
      },
      studentEnrollment: {
        include: {
          student: true,
          class: true,
          section: true,
          academicYear: true,
        },
      },
    } satisfies Prisma.FeePaymentInclude;

export async function createFeePaymentInTransaction(
  tx: Prisma.TransactionClient,
  schoolId: string,
  input: FeePaymentInput,
  options?: { enforcePartialPolicy?: boolean },
) {
  const enrollment = await tx.studentEnrollment.findFirst({
    where: {
      id: input.studentEnrollmentId,
      schoolId,
      student: { status: { in: ["ACTIVE", "ALUMNI"] } },
    },
  });

  if (!enrollment) {
    throw new Error("Active or alumni student enrollment not found.");
  }

  const installmentIds = input.allocations.map(
    (item) => item.studentFeeInstallmentId,
  );

  const installments = await tx.studentFeeInstallment.findMany({
    where: {
      id: { in: installmentIds },
      studentFeeItem: {
        studentFee: {
          schoolId,
          studentEnrollmentId: input.studentEnrollmentId,
          active: true,
        },
      },
    },
    include: {
      studentFeeItem: {
        include: {
          studentFee: true,
          feeCategory: true,
        },
      },
    },
  });

  if (installments.length !== installmentIds.length) {
    throw new Error(
      "One or more fee installments were not found for this student.",
    );
  }

  const studentFeeIds = [
    ...new Set(
      installments.map(
        (installment) => installment.studentFeeItem.studentFee.id,
      ),
    ),
  ];

  const sequencedInstallments = await tx.studentFeeInstallment.findMany({
    where: {
      studentFeeItem: {
        studentFeeId: { in: studentFeeIds },
      },
    },
    select: {
      id: true,
      name: true,
      sequence: true,
      payableAmount: true,
      paidAmount: true,
      status: true,
      studentFeeItem: {
        select: { studentFeeId: true },
      },
    },
  });

  const sequenceViolation = findInstallmentSequenceViolation(
    sequencedInstallments.map((installment) => ({
      id: installment.id,
      name: installment.name,
      studentFeeId: installment.studentFeeItem.studentFeeId,
      sequence: installment.sequence,
      payableAmount: Number(installment.payableAmount),
      paidAmount: Number(installment.paidAmount),
      status: installment.status,
    })),
    input.allocations,
  );

  if (sequenceViolation) {
    throw new Error(
      `Pay ${sequenceViolation.blockingInstallmentName} in full before paying ${sequenceViolation.installmentName}.`,
    );
  }

  let totalAmount = new Prisma.Decimal(0);

  const allocationData = input.allocations.map((allocation) => {
    const installment = installments.find(
      (item) => item.id === allocation.studentFeeInstallmentId,
    );

    if (!installment) {
      throw new Error("Fee installment not found.");
    }

    const payable = new Prisma.Decimal(installment.payableAmount);
    const paid = new Prisma.Decimal(installment.paidAmount);
    const amount = new Prisma.Decimal(allocation.amount);
    const balance = payable.minus(paid);

    if (amount.greaterThan(balance)) {
      throw new Error(
        `Payment amount exceeds the balance for ${installment.name}.`,
      );
    }

    totalAmount = totalAmount.plus(amount);

    return {
      studentFeeInstallmentId: allocation.studentFeeInstallmentId,
      amount: allocation.amount,
    };
  });

  if (totalAmount.lessThanOrEqualTo(0) || totalAmount.greaterThan("9999999999.99")) {
    throw new Error("Payment total must be greater than zero and within the supported amount limit.");
  }

  let validatedRemarks: string | null = input.remarks?.trim() || null;

  if (options?.enforcePartialPolicy !== false) {
    const school = await tx.school.findUnique({
      where: { id: schoolId },
      select: { allowPartialTermPayments: true },
    });
    const partialCheck = validatePartialTermPaymentPolicy({
      allowPartialTermPayments: Boolean(school?.allowPartialTermPayments),
      remarks: input.remarks,
      installments: installments.map((installment) => ({
        id: installment.id,
        name: installment.name,
        payableAmount: Number(installment.payableAmount),
        paidAmount: Number(installment.paidAmount),
      })),
      allocations: input.allocations,
    });
    if (!partialCheck.ok) {
      throw new ApiError(partialCheck.status, partialCheck.message);
    }
    validatedRemarks = partialCheck.remarks;
  }

  const receiptNo = `FEE-${Date.now()}-${randomBytes(6)
    .toString("hex")
    .toUpperCase()}`;

  const payment = await tx.feePayment.create({
    data: {
      schoolId,
      studentEnrollmentId: input.studentEnrollmentId,
      receiptNo,
      paymentDate: new Date(input.paymentDate),
      amount: totalAmount,
      paymentMode: input.paymentMode,
      referenceNo: input.referenceNo || null,
      remarks: validatedRemarks,
      status: "SUCCESS",
      allocations: {
        create: allocationData,
      },
    },
    include: paymentInclude,
  });

  for (const allocation of input.allocations) {
    const installment = installments.find(
      (item) => item.id === allocation.studentFeeInstallmentId,
    );

    if (!installment) continue;

    const newPaidAmount = new Prisma.Decimal(installment.paidAmount).plus(
      allocation.amount,
    );
    const payableAmount = new Prisma.Decimal(installment.payableAmount);

    await tx.studentFeeInstallment.update({
      where: { id: installment.id },
      data: {
        paidAmount: newPaidAmount,
        status: newPaidAmount.greaterThanOrEqualTo(payableAmount)
          ? "PAID"
          : "PARTIAL",
      },
    });
  }

  return payment;
}

// The payment, allocation balances, and retry receipt commit together. A lost
// HTTP response cannot leave a committed payment without its retry identity.
export async function createIdempotentFeePayment(
  schoolId: string, userId: string, input: FeePaymentInput, key: string | null,
) {
  if (input.paymentMode === "ONLINE") {
    throw new ApiError(400, "Cashfree payments must be confirmed through online payment verification. Starting checkout does not record a fee payment.");
  }
  if (key === null) {
    const payment = await runSerializableTransaction(tx => createFeePaymentInTransaction(tx, schoolId, input));
    return { payment, replayed: false };
  }
  if (!isPaymentRequestKey(key)) throw new ApiError(400, "Idempotency-Key must be a valid UUID.");
  const id = key.toLowerCase();
  const scope = "fee-payment:" + createHash("sha256").update(paymentPayloadIdentity(input)).digest("hex");
  const execute = () => runSerializableTransaction(async tx => {
    const existing = await tx.offlineMutationReceipt.findUnique({ where: { id } });
    if (existing) {
      if (existing.schoolId !== schoolId || existing.userId !== userId || existing.scope !== scope) {
        throw new ApiError(409, "This payment request key is already in use.");
      }
      const result = existing.result;
      if (existing.status !== "COMPLETED" || !result || typeof result !== "object" || Array.isArray(result) || typeof result.paymentId !== "string") {
        throw new ApiError(409, "Payment request requires review before retrying.");
      }
      const payment = await tx.feePayment.findFirst({ where: { id: result.paymentId, schoolId }, include: paymentInclude });
      if (!payment) throw new ApiError(409, "Original payment requires review.");
      return { payment, replayed: true };
    }
    await tx.offlineMutationReceipt.create({ data: { id, schoolId, userId, scope } });
    const payment = await createFeePaymentInTransaction(tx, schoolId, input);
    await tx.offlineMutationReceipt.update({ where: { id }, data: {
      status: "COMPLETED", result: { paymentId: payment.id }, completedAt: new Date(),
    } });
    return { payment, replayed: false };
  });
  try {
    return await execute();
  } catch (error) {
    // A concurrent insert of the same UUID may surface as a unique constraint
    // conflict rather than a serialization conflict. Replay in a fresh tx.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return execute();
    throw error;
  }
}

// Resolves an uncertain request without racing a late payment submission.
export async function resolvePendingFeePayment(schoolId: string, userId: string, key: string) {
  if (!isPaymentRequestKey(key)) throw new ApiError(400, "Idempotency-Key must be a valid UUID.");
  const id = key.toLowerCase();
  const abandonedScope = "fee-payment:abandoned";
  const execute = () => runSerializableTransaction(async tx => {
    const existing = await tx.offlineMutationReceipt.findUnique({ where: { id } });
    if (existing) {
      if (existing.schoolId !== schoolId || existing.userId !== userId || !existing.scope.startsWith("fee-payment:")) {
        throw new ApiError(409, "This payment request cannot be resolved by this account.");
      }
      if (existing.scope === abandonedScope && existing.status === "COMPLETED") return { outcome: "CANCELED" as const };
      const result = existing.result;
      if (existing.status !== "COMPLETED" || !result || typeof result !== "object" || Array.isArray(result) || typeof result.paymentId !== "string") {
        throw new ApiError(409, "Payment request requires manual review.");
      }
      const payment = await tx.feePayment.findFirst({ where: { id: result.paymentId, schoolId }, select: { id: true, status: true } });
      if (!payment) throw new ApiError(409, "Original payment requires manual review.");
      return { outcome: "RECORDED" as const, paymentId: payment.id, paymentStatus: payment.status };
    }
    // Tombstone the UUID. If the original request arrives later, its scope
    // differs and the normal idempotent payment path refuses to post it.
    await tx.offlineMutationReceipt.create({ data: { id, schoolId, userId, scope: abandonedScope, status: "COMPLETED", completedAt: new Date() } });
    return { outcome: "CANCELED" as const };
  });
  try { return await execute(); }
  catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return execute();
    throw error;
  }
}

export const feePaymentRepository = {
  async create(
    schoolId: string,
    input: FeePaymentInput,
  ) {
    return runSerializableTransaction((tx) =>
      createFeePaymentInTransaction(tx, schoolId, input),
    );
  },

  async void(
    schoolId: string,
    paymentId: string,
    reason: string,
    voidedBy: string,
  ) {
    return reversePayment(schoolId, paymentId, reason, voidedBy, "VOID");
  },

  async refund(
    schoolId: string,
    paymentId: string,
    reason: string,
    refundedBy: string,
  ) {
    return reversePayment(schoolId, paymentId, reason, refundedBy, "REFUNDED");
  },
};

async function reversePayment(
  schoolId: string,
  paymentId: string,
  reason: string,
  actorUserId: string,
  targetStatus: "VOID" | "REFUNDED",
) {
    return runSerializableTransaction(async (tx) => {
      const payment = await tx.feePayment.findFirst({
        where: {
          id: paymentId,
          schoolId,
        },
        include: {
          allocations: {
            include: {
              studentFeeInstallment: true,
            },
          },
        },
      });

      if (!payment) {
        throw new Error("Payment not found.");
      }

      if (payment.status === "VOID" || payment.status === "REFUNDED") {
        throw new Error("This payment has already been reversed.");
      }

      if (payment.status !== "SUCCESS") {
        throw new Error("Only successful payments can be voided.");
      }

      for (const allocation of payment.allocations) {
        const installment = allocation.studentFeeInstallment;
        const newPaidAmount = Prisma.Decimal.max(
          0,
          new Prisma.Decimal(installment.paidAmount).minus(allocation.amount),
        );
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
    });
}
