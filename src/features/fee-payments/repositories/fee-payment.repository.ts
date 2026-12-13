import { randomBytes } from "node:crypto";
import { ApiError } from "@/lib/errors";
import { manualPaymentId,matchesPaymentRequest } from "../payment-replay";
import { writeAuditLog,type AuditActor } from "@/lib/audit";
import { studentActivityService } from "@/features/students/services/student-activity.service";

import { Prisma } from "@/generated/prisma/client";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { findInstallmentSequenceViolation } from "../installment-sequence";
import type { FeePaymentInput } from "../schemas/fee-payment.schema";

export async function createFeePaymentInTransaction(
  tx: Prisma.TransactionClient,
  schoolId: string,
  input: FeePaymentInput,
  paymentId?:string,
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

  let totalAmount = 0;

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

    totalAmount += allocation.amount;

    return {
      studentFeeInstallmentId: allocation.studentFeeInstallmentId,
      amount: allocation.amount,
    };
  });

  if (totalAmount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  const receiptNo = `FEE-${Date.now()}-${randomBytes(6)
    .toString("hex")
    .toUpperCase()}`;

  const payment = await tx.feePayment.create({
    data: {
      ...(paymentId?{id:paymentId}:{}),
      schoolId,
      studentEnrollmentId: input.studentEnrollmentId,
      receiptNo,
      paymentDate: new Date(input.paymentDate),
      amount: totalAmount,
      paymentMode: input.paymentMode,
      referenceNo: input.referenceNo || null,
      remarks: input.remarks || null,
      status: "SUCCESS",
      allocations: {
        create: allocationData,
      },
    },
    include: {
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
    },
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

const replayInclude={allocations:{include:{studentFeeInstallment:{include:{studentFeeItem:{include:{feeCategory:true}}}}}},studentEnrollment:{include:{student:true,class:true,section:true,academicYear:true}}} satisfies Prisma.FeePaymentInclude;

export const feePaymentRepository = {
  /** Manual payments: use one immutable request key per attempt; repeat returns the same receipt. */
  async createManual(schoolId:string,input:FeePaymentInput,actor:AuditActor){
    const id=input.idempotencyKey?manualPaymentId(schoolId,input.idempotencyKey):undefined;
    const execute=()=>runSerializableTransaction(async tx=>{
      if(id){
        const existing=await tx.feePayment.findFirst({where:{id,schoolId},include:replayInclude});
        if(existing){
          if(!matchesPaymentRequest(existing,input))throw new ApiError(409,"This payment request was already used with different details. Review Payment History.");
          if(existing.status!=="SUCCESS")throw new ApiError(409,"The original payment was reversed. Review its receipt before starting a new payment.");
          return {payment:existing,replayed:true};
        }
      }
      const payment=await createFeePaymentInTransaction(tx,schoolId,input,id);
      const metadata={receiptNo:payment.receiptNo,amount:Number(payment.amount),paymentMode:payment.paymentMode};
      await studentActivityService.create({schoolId,studentId:payment.studentEnrollment.studentId,enrollmentId:payment.studentEnrollmentId,performedByUserId:actor.userId,type:"FEE_PAYMENT",title:"Fee payment recorded",description:`₹${Number(payment.amount).toLocaleString("en-IN")} received. Receipt: ${payment.receiptNo}.`,sourceType:"FEE_PAYMENT",sourceId:payment.id,metadata},tx);
      await writeAuditLog(tx,{actor,module:"FEES",action:"COLLECT",entityType:"FEE_PAYMENT",entityId:payment.id,summary:`Collected ₹${Number(payment.amount).toLocaleString("en-IN")} for ${payment.studentEnrollment.student.fullName||payment.studentEnrollment.student.admissionNo}; receipt ${payment.receiptNo}.`,metadata});
      return {payment,replayed:false};
    });
    try{return await execute();}catch(error){
      // Concurrent identical keys can collide at the unique primary key rather than produce P2034.
      if(id&&typeof error==="object"&&error!==null&&"code" in error&&error.code==="P2002")return execute();
      throw error;
    }
  },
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
