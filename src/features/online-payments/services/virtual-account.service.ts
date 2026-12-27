import { Prisma } from "@/generated/prisma/client";
import { createFeePaymentInTransaction } from "@/features/fee-payments/repositories/fee-payment.repository";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import {
  allocateVirtualCreditFifo,
  buildVirtualAccountNumber,
  buildVirtualUpiId,
} from "../virtual-account";

function money(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toDecimalPlaces(2);
}

export const virtualAccountService = {
  async getOrProvisionStudentVirtualAccount(schoolId: string, studentId: string) {
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        virtualAccountEnabled: true,
        virtualAccountPrefix: true,
        virtualAccountIfsc: true,
        virtualAccountBankName: true,
        virtualUpiSuffix: true,
      },
    });

    if (
      !school?.virtualAccountEnabled ||
      !school.virtualAccountPrefix ||
      !school.virtualAccountIfsc ||
      !school.virtualAccountBankName
    ) {
      return null;
    }

    const existing = await prisma.studentVirtualAccount.findFirst({
      where: { schoolId, studentId, active: true },
    });
    if (existing) return existing;

    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId },
      select: { id: true, admissionNo: true },
    });
    if (!student) throw new ApiError(404, "Student not found.");

    const accountNumber = buildVirtualAccountNumber(
      school.virtualAccountPrefix,
      student.admissionNo,
    );
    const virtualUpiId = buildVirtualUpiId(
      school.virtualAccountPrefix,
      student.admissionNo,
      school.virtualUpiSuffix,
    );

    return prisma.studentVirtualAccount.upsert({
      where: { studentId: student.id },
      create: {
        schoolId,
        studentId: student.id,
        accountNumber,
        ifscCode: school.virtualAccountIfsc,
        bankName: school.virtualAccountBankName,
        virtualUpiId,
        active: true,
      },
      update: {
        accountNumber,
        ifscCode: school.virtualAccountIfsc,
        bankName: school.virtualAccountBankName,
        virtualUpiId,
        active: true,
      },
    });
  },

  async reconcileIncomingCredit(input: {
    schoolId?: string;
    schoolSlug?: string;
    accountNumber?: string;
    virtualUpiId?: string;
    utr: string;
    amount: number;
    paymentMode: "UPI" | "NEFT" | "IMPS" | "RTGS";
    payerName?: string;
    payerVpa?: string;
    rawPayload?: Record<string, unknown>;
  }) {
    const cleanUtr = input.utr.trim().toUpperCase();
    if (!cleanUtr || input.amount <= 0) {
      throw new ApiError(400, "Valid UTR and positive amount are required.");
    }

    return runSerializableTransaction(async (tx) => {
      let schoolId = input.schoolId;
      if (!schoolId && input.schoolSlug) {
        const s = await tx.school.findUnique({
          where: { slug: input.schoolSlug },
          select: { id: true },
        });
        schoolId = s?.id;
      }

      const account = await tx.studentVirtualAccount.findFirst({
        where: {
          ...(schoolId ? { schoolId } : {}),
          active: true,
          OR: [
            ...(input.accountNumber
              ? [{ accountNumber: input.accountNumber.trim().toUpperCase() }]
              : []),
            ...(input.virtualUpiId
              ? [{ virtualUpiId: input.virtualUpiId.trim().toLowerCase() }]
              : []),
          ],
        },
        select: { id: true, schoolId: true, studentId: true, accountNumber: true },
      });

      if (!account) {
        throw new ApiError(404, "Matching student virtual account not found.");
      }

      const existingTx = await tx.virtualAccountTransaction.findUnique({
        where: { schoolId_utr: { schoolId: account.schoolId, utr: cleanUtr } },
      });
      if (existingTx) {
        return { transaction: existingTx, alreadyProcessed: true };
      }

      const enrollment = await tx.studentEnrollment.findFirst({
        where: { schoolId: account.schoolId, studentId: account.studentId, active: true },
        orderBy: [{ createdAt: "desc" }],
        select: { id: true },
      });

      const pendingInstallments = enrollment
        ? await tx.studentFeeInstallment.findMany({
            where: {
              status: { in: ["PENDING", "PARTIAL"] },
              studentFeeItem: {
                studentFee: {
                  schoolId: account.schoolId,
                  studentEnrollmentId: enrollment.id,
                },
              },
            },
            orderBy: [{ dueDate: "asc" }],
            select: {
              id: true,
              dueDate: true,
              amount: true,
              paidAmount: true,
            },
          })
        : [];

      const { allocations, unallocatedAmount } = allocateVirtualCreditFifo(
        pendingInstallments.map((inst) => ({
          id: inst.id,
          dueDate: inst.dueDate,
          balanceAmount: Number(money(inst.amount).sub(money(inst.paidAmount))),
        })),
        input.amount,
      );

      let feePaymentId: string | null = null;
      let status: "RECONCILED" | "UNMATCHED" = "UNMATCHED";

      if (enrollment && allocations.length > 0 && unallocatedAmount === 0) {
        const payment = await createFeePaymentInTransaction(
          tx,
          account.schoolId,
          {
            studentEnrollmentId: enrollment.id,
            paymentDate: new Intl.DateTimeFormat("en-CA", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              timeZone: "Asia/Kolkata",
            }).format(new Date()),
            paymentMode: input.paymentMode === "UPI" ? "UPI" : "BANK_TRANSFER",
            referenceNo: cleanUtr,
            remarks: `Auto-collected via Virtual Account ${account.accountNumber} (${input.paymentMode})`,
            allocations: allocations.map((a) => ({
              studentFeeInstallmentId: a.installmentId,
              amount: a.amount,
            })),
          },
          // Incoming bank transfers represent funds already received externally.
          { enforcePartialPolicy: false },
        );
        feePaymentId = payment.id;
        status = "RECONCILED";
      }

      const txRecord = await tx.virtualAccountTransaction.create({
        data: {
          schoolId: account.schoolId,
          virtualAccountId: account.id,
          utr: cleanUtr,
          amount: money(input.amount),
          paymentMode: input.paymentMode,
          payerName: input.payerName || null,
          payerVpa: input.payerVpa || null,
          status,
          feePaymentId,
          rawPayload: (input.rawPayload ?? {}) as Prisma.InputJsonValue,
        },
      });

      return { transaction: txRecord, alreadyProcessed: false };
    });
  },
};
