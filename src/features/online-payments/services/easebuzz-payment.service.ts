import { createHash, createHmac, randomBytes } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { findInstallmentSequenceViolation } from "@/features/fee-payments/installment-sequence";
import {
  formatGatewayPaymentRemarks,
  validatePartialTermPaymentPolicy,
} from "@/features/fee-payments/partial-payment-policy";
import { notifyFeePayment } from "@/features/notifications/events";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import {
  allocateCashfreeAmount,
  cashfreeAllocationExceedsBalance,
  CashfreeAmountError,
} from "../cashfree-allocation";
import {
  easebuzzPayUrl,
  getEasebuzzMode,
  getEasebuzzSalt,
  initiateEasebuzzLink,
  retrieveEasebuzzTransaction,
  type EasebuzzTransaction,
} from "../easebuzz";
import type { CashfreeOrderInput } from "../schemas/cashfree-order.schema";

function normalizedIndianPhone(values: Array<string | null | undefined>) {
  for (const value of values) {
    const digits = value?.replace(/\D/g, "") ?? "";
    const phone = digits.length > 10 ? digits.slice(-10) : digits;
    if (/^[6-9]\d{9}$/.test(phone)) return phone;
  }
  return null;
}

function sanitizePipeField(value: string, fallback: string) {
  const cleaned = value.replace(/[|\r\n]+/g, " ").trim();
  return (cleaned || fallback).slice(0, 80);
}

function providerOrderId() {
  return `SDB-EB-${Date.now()}-${randomBytes(4).toString("hex")}`;
}

function receiptNo() {
  return `FEE-${Date.now()}-${randomBytes(6).toString("hex").toUpperCase()}`;
}

function callbackOrigin(requestOrigin: string) {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  const origin = configured || requestOrigin;

  try {
    const url = new URL(origin);
    if (getEasebuzzMode() === "production" && url.protocol !== "https:") {
      throw new Error("HTTPS is required");
    }
    return url.origin;
  } catch {
    throw new ApiError(503, "The payment callback URL is not configured correctly.");
  }
}

function money(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toDecimalPlaces(2);
}

export function hashEasebuzzPublicToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function easebuzzPublicToken(orderId: string) {
  return createHmac("sha256", getEasebuzzSalt())
    .update(`schooldb-easebuzz:${orderId}`)
    .digest("base64url");
}

export const easebuzzPaymentService = {
  async createOrder({
    input,
    schoolId,
    enrollmentId,
    requestedByUserId,
    requestOrigin,
    userEmail,
    userPhone,
    initiator = "SELF_SERVICE",
  }: {
    input: CashfreeOrderInput & {
      amount?: number;
      allocations?: Array<{ installmentId: string; amount: number }>;
      remarks?: string;
    };
    schoolId: string;
    enrollmentId: string;
    requestedByUserId: string;
    requestOrigin: string;
    userEmail?: string | null;
    userPhone?: string | null;
    initiator?: "SELF_SERVICE" | "STAFF_QR";
  }) {
    const prepared = await runSerializableTransaction(async (tx) => {
      const existing = await tx.cashfreePaymentOrder.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        if (existing.gateway !== "EASEBUZZ") {
          throw new ApiError(409, "Idempotency key belongs to another gateway.");
        }
        return { order: existing, customer: null };
      }

      const uniqueIds = [...new Set(input.installmentIds)];
      if (uniqueIds.length !== input.installmentIds.length) {
        throw new ApiError(400, "Each installment can be selected only once.");
      }

      const student = await tx.student.findFirst({
        where: {
          id: input.studentId,
          schoolId,
          status: { in: ["ACTIVE", "ALUMNI"] },
          enrollments: { some: { id: enrollmentId } },
        },
        select: {
          fullName: true,
          admissionNo: true,
          email: true,
          fatherEmail: true,
          motherEmail: true,
          phone: true,
          fatherPhone: true,
          motherPhone: true,
          guardianPhone: true,
          alternatePhone: true,
        },
      });
      if (!student) {
        throw new ApiError(404, "Active or alumni student enrollment not found.");
      }

      const installments = await tx.studentFeeInstallment.findMany({
        where: {
          id: { in: uniqueIds },
          studentFeeItem: {
            studentFee: { schoolId, studentEnrollmentId: enrollmentId, active: true },
          },
        },
        select: {
          id: true,
          name: true,
          sequence: true,
          payableAmount: true,
          paidAmount: true,
          status: true,
          studentFeeItem: { select: { studentFeeId: true } },
        },
      });

      if (installments.length !== uniqueIds.length) {
        throw new ApiError(400, "One or more selected installments are unavailable.");
      }

      const installmentsById = new Map(installments.map((item) => [item.id, item]));
      const orderedInstallments = uniqueIds.map((id) => installmentsById.get(id)!);
      const outstanding = orderedInstallments.map((item) => ({
        id: item.id,
        outstanding: Number(money(item.payableAmount).minus(item.paidAmount)),
      }));
      if (outstanding.some((item) => item.outstanding <= 0)) {
        throw new ApiError(409, "A selected installment has already been paid.");
      }

      let allocations: Array<{
        studentFeeInstallmentId: string;
        amount: Prisma.Decimal;
      }>;
      let amount: Prisma.Decimal;

      if (input.allocations) {
        const requestedAllocations = new Map(
          input.allocations.map((allocation) => [
            allocation.installmentId,
            money(allocation.amount),
          ]),
        );
        allocations = orderedInstallments.map((installment) => ({
          studentFeeInstallmentId: installment.id,
          amount: requestedAllocations.get(installment.id)!,
        }));
        for (const allocation of allocations) {
          const balance = outstanding.find(
            (item) => item.id === allocation.studentFeeInstallmentId,
          )!.outstanding;
          if (
            allocation.amount.lessThanOrEqualTo(0) ||
            allocation.amount.greaterThan(money(balance))
          ) {
            throw new ApiError(
              400,
              "Each allocation must be positive and within its installment balance.",
            );
          }
        }
        amount = allocations.reduce(
          (total, allocation) => total.plus(allocation.amount),
          money(0),
        );
        if (input.amount !== undefined && !amount.equals(money(input.amount))) {
          throw new ApiError(400, "Payment amount must equal the installment allocations.");
        }
      } else {
        let allocationResult;
        try {
          const maximumAmount = outstanding.reduce(
            (total, item) => total + item.outstanding,
            0,
          );
          allocationResult = allocateCashfreeAmount(
            outstanding,
            input.amount ?? maximumAmount,
          );
        } catch (error) {
          if (error instanceof CashfreeAmountError) {
            throw new ApiError(400, error.message);
          }
          throw error;
        }
        allocations = allocationResult.allocations.map((allocation) => ({
          studentFeeInstallmentId: allocation.studentFeeInstallmentId,
          amount: money(allocation.amount),
        }));
        amount = money(allocationResult.amount);
      }

      const studentFeeIds = [
        ...new Set(installments.map((item) => item.studentFeeItem.studentFeeId)),
      ];
      const sequencedInstallments = await tx.studentFeeInstallment.findMany({
        where: { studentFeeItem: { studentFeeId: { in: studentFeeIds } } },
        select: {
          id: true,
          name: true,
          sequence: true,
          payableAmount: true,
          paidAmount: true,
          status: true,
          studentFeeItem: { select: { studentFeeId: true } },
        },
      });
      const sequenceViolation = findInstallmentSequenceViolation(
        sequencedInstallments.map((item) => ({
          id: item.id,
          name: item.name,
          studentFeeId: item.studentFeeItem.studentFeeId,
          sequence: item.sequence,
          payableAmount: Number(item.payableAmount),
          paidAmount: Number(item.paidAmount),
          status: item.status,
        })),
        allocations.map((allocation) => ({
          studentFeeInstallmentId: allocation.studentFeeInstallmentId,
          amount: Number(allocation.amount),
        })),
      );
      if (sequenceViolation) {
        throw new ApiError(
          400,
          `Pay ${sequenceViolation.blockingInstallmentName} in full before paying ${sequenceViolation.installmentName}.`,
        );
      }

      const school = await tx.school.findUnique({
        where: { id: schoolId },
        select: { allowPartialTermPayments: true },
      });
      const partialCheck = validatePartialTermPaymentPolicy({
        allowPartialTermPayments: Boolean(school?.allowPartialTermPayments),
        remarks: input.remarks,
        installments: orderedInstallments.map((installment) => ({
          id: installment.id,
          name: installment.name,
          payableAmount: Number(installment.payableAmount),
          paidAmount: Number(installment.paidAmount),
        })),
        allocations: allocations.map((allocation) => ({
          studentFeeInstallmentId: allocation.studentFeeInstallmentId,
          amount: Number(allocation.amount),
        })),
      });
      if (!partialCheck.ok) {
        throw new ApiError(partialCheck.status, partialCheck.message);
      }

      if (amount.lessThan(1)) {
        throw new ApiError(400, "The online payment total must be at least ₹1.");
      }

      const phone = normalizedIndianPhone([
        input.customerPhone,
        student.phone,
        student.fatherPhone,
        student.motherPhone,
        student.guardianPhone,
        student.alternatePhone,
        userPhone,
      ]);
      if (!phone) {
        throw new ApiError(
          400,
          "Add a valid 10-digit mobile number to the student or parent profile before paying online.",
        );
      }

      const newOrderId = providerOrderId();
      const publicToken = easebuzzPublicToken(newOrderId);
      const order = await tx.cashfreePaymentOrder.create({
        data: {
          schoolId,
          studentEnrollmentId: enrollmentId,
          gateway: "EASEBUZZ",
          providerOrderId: newOrderId,
          idempotencyKey: input.idempotencyKey,
          publicTokenHash: hashEasebuzzPublicToken(publicToken),
          amount,
          remarks: partialCheck.remarks,
          initiatedBy: initiator,
          requestedByUserId,
          allocations: { create: allocations },
        },
      });

      const email = sanitizePipeField(
        student.email ||
          student.fatherEmail ||
          student.motherEmail ||
          userEmail ||
          `fee-${student.admissionNo.replace(/[^a-zA-Z0-9]/g, "")}@schooldb.in`,
        "payments@schooldb.in",
      );

      return {
        order,
        customer: {
          name: sanitizePipeField(student.fullName || student.admissionNo, "Student"),
          phone,
          email,
          admissionNo: student.admissionNo,
        },
      };
    });

    const publicToken = easebuzzPublicToken(prepared.order.providerOrderId);
    const publicOrigin = callbackOrigin(requestOrigin);

    if (prepared.order.status === "ACTIVE" && prepared.order.paymentSessionId) {
      return {
        orderId: prepared.order.providerOrderId,
        payUrl: easebuzzPayUrl(prepared.order.paymentSessionId),
        publicUrl: `${publicOrigin}/pay/easebuzz/${prepared.order.providerOrderId}/${publicToken}`,
        amount: Number(prepared.order.amount),
        mode: getEasebuzzMode(),
      };
    }

    if (!prepared.customer) {
      throw new ApiError(409, "This payment request can no longer be opened.");
    }

    try {
      const callbackUrl = `${publicOrigin}/api/v1/public/payments/easebuzz/callback`;
      const initiated = await initiateEasebuzzLink({
        txnid: prepared.order.providerOrderId,
        amount: Number(prepared.order.amount),
        productinfo: sanitizePipeField(
          `School Fee ${prepared.customer.admissionNo}`,
          "School Fee",
        ),
        firstname: prepared.customer.name,
        phone: prepared.customer.phone,
        email: prepared.customer.email,
        surl: callbackUrl,
        furl: callbackUrl,
        udf1: publicToken,
      });

      await prisma.cashfreePaymentOrder.update({
        where: { id: prepared.order.id },
        data: { status: "ACTIVE", paymentSessionId: initiated.accessKey },
      });

      return {
        orderId: prepared.order.providerOrderId,
        payUrl: initiated.payUrl,
        publicUrl: `${publicOrigin}/pay/easebuzz/${prepared.order.providerOrderId}/${publicToken}`,
        amount: Number(prepared.order.amount),
        mode: getEasebuzzMode(),
      };
    } catch (error) {
      await prisma.cashfreePaymentOrder.updateMany({
        where: { id: prepared.order.id, status: "CREATED" },
        data: {
          status: "FAILED",
          failureReason:
            error instanceof Error
              ? error.message.slice(0, 500)
              : "Easebuzz order creation failed",
        },
      });
      throw error;
    }
  },

  async verifyAndSettle(
    txnid: string,
    verifiedCallback?: EasebuzzTransaction,
  ) {
    const localOrder = await prisma.cashfreePaymentOrder.findUnique({
      where: { providerOrderId: txnid },
    });
    if (!localOrder || localOrder.gateway !== "EASEBUZZ") {
      throw new ApiError(404, "Payment order not found.");
    }
    if (localOrder.feePaymentId) return localOrder;

    const txRecord = verifiedCallback ?? (await retrieveEasebuzzTransaction(txnid));
    if (!txRecord) {
      return localOrder;
    }

    const providerStatus = (txRecord.status ?? "").trim().toLowerCase();

    if (providerStatus !== "success") {
      const terminalFailure = ["failure", "failed", "usercancelled", "dropped"].includes(
        providerStatus,
      );
      if (terminalFailure) {
        return prisma.cashfreePaymentOrder.update({
          where: { id: localOrder.id },
          data: {
            status: "FAILED",
            failureReason:
              txRecord.error_Message?.slice(0, 500) ||
              `Easebuzz status: ${txRecord.status || "failed"}`,
          },
        });
      }
      return localOrder;
    }

    const paidAmount = txRecord.amount !== undefined ? money(txRecord.amount) : null;
    if (!paidAmount || !paidAmount.equals(localOrder.amount)) {
      await prisma.cashfreePaymentOrder.update({
        where: { id: localOrder.id },
        data: {
          status: "REVIEW_REQUIRED",
          failureReason: "Easebuzz amount mismatch",
        },
      });
      throw new ApiError(409, "Payment requires manual review.");
    }

    const paymentReference =
      txRecord.easepayid?.trim() ||
      txRecord.bank_ref_num?.trim() ||
      localOrder.providerOrderId;

    const settledOrder = await runSerializableTransaction(async (tx) => {
      const order = await tx.cashfreePaymentOrder.findUniqueOrThrow({
        where: { id: localOrder.id },
        include: {
          allocations: { include: { studentFeeInstallment: true } },
        },
      });
      if (order.feePaymentId) return order;

      const changedBalance = order.allocations.some((allocation) => {
        const installment = allocation.studentFeeInstallment;
        const balance = money(installment.payableAmount).minus(installment.paidAmount);
        return cashfreeAllocationExceedsBalance(
          Number(balance),
          Number(allocation.amount),
        );
      });
      if (changedBalance) {
        return tx.cashfreePaymentOrder.update({
          where: { id: order.id },
          data: {
            status: "REVIEW_REQUIRED",
            providerPaymentId: paymentReference,
            failureReason: "Fee balance changed after checkout started",
          },
        });
      }

      const payment = await tx.feePayment.create({
        data: {
          schoolId: order.schoolId,
          studentEnrollmentId: order.studentEnrollmentId,
          receiptNo: receiptNo(),
          paymentDate: new Date(),
          amount: order.amount,
          paymentMode: "ONLINE",
          referenceNo: paymentReference,
          remarks: formatGatewayPaymentRemarks("Easebuzz", order.providerOrderId, order.remarks),
          status: "SUCCESS",
          allocations: {
            create: order.allocations.map((allocation) => ({
              studentFeeInstallmentId: allocation.studentFeeInstallmentId,
              amount: allocation.amount,
            })),
          },
        },
      });

      const enrollment = await tx.studentEnrollment.findUniqueOrThrow({
        where: { id: order.studentEnrollmentId },
        select: { id: true, studentId: true },
      });
      await tx.studentActivity.create({
        data: {
          schoolId: order.schoolId,
          studentId: enrollment.studentId,
          enrollmentId: enrollment.id,
          type: "FEE_PAYMENT",
          title: "Online fee payment received",
          description: `₹${Number(order.amount).toLocaleString("en-IN")} received via Easebuzz. Receipt: ${payment.receiptNo}.`,
          sourceType: "FEE_PAYMENT",
          sourceId: payment.id,
          metadata: {
            receiptNo: payment.receiptNo,
            amount: Number(order.amount),
            paymentMode: "ONLINE",
            gateway: "EASEBUZZ",
          },
        },
      });

      for (const allocation of order.allocations) {
        const installment = allocation.studentFeeInstallment;
        const paid = money(installment.paidAmount).plus(allocation.amount);
        await tx.studentFeeInstallment.update({
          where: { id: installment.id },
          data: {
            paidAmount: paid,
            status: paid.greaterThanOrEqualTo(installment.payableAmount)
              ? "PAID"
              : "PARTIAL",
          },
        });
      }

      return tx.cashfreePaymentOrder.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          providerPaymentId: paymentReference,
          feePaymentId: payment.id,
          paidAt: new Date(),
          failureReason: null,
        },
      });
    });

    if (settledOrder.feePaymentId) {
      try {
        await notifyFeePayment(settledOrder.feePaymentId, settledOrder.schoolId);
      } catch (error) {
        console.error("Easebuzz payment notification failed", error);
      }
    }

    return settledOrder;
  },

  async listStaffTransactions(schoolId: string, limit = 100) {
    const orders = await prisma.cashfreePaymentOrder.findMany({
      where: { schoolId, gateway: "EASEBUZZ" },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 200),
      include: {
        studentEnrollment: {
          select: {
            student: { select: { fullName: true, admissionNo: true } },
          },
        },
        feePayment: {
          select: { id: true, receiptNo: true, paymentDate: true },
        },
      },
    });

    return orders.map((order) => ({
      id: order.id,
      orderId: order.providerOrderId,
      paymentId: order.providerPaymentId,
      amount: Number(order.amount),
      status: order.status,
      initiatedBy: order.initiatedBy,
      failureReason: order.failureReason,
      paidAt: order.paidAt?.toISOString() ?? null,
      createdAt: order.createdAt.toISOString(),
      studentName: order.studentEnrollment.student.fullName,
      admissionNo: order.studentEnrollment.student.admissionNo,
      receiptNo: order.feePayment?.receiptNo ?? null,
      feePaymentId: order.feePayment?.id ?? null,
    }));
  },
};
