import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { apiHandler } from "@/lib/api";
import { requirePermission, requireRole } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";

import { feePaymentSchema } from "@/features/fee-payments/schemas/fee-payment.schema";
import { createIdempotentFeePayment } from "@/features/fee-payments/repositories/fee-payment.repository";
import { findPartialTermAllocations } from "@/features/fee-payments/partial-payment-policy";
import { receiptIdentity } from "@/features/fee-payments/receipt-context";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { notifyFeePayment } from "@/features/notifications/events";
import { studentActivityService } from "@/features/students/services/student-activity.service";
import { parseFeeColumnSort, paymentOrderBy, PAYMENT_SORT_COLUMNS } from "@/features/fees/fee-table-sort";

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "RECEPTIONIST",
    ]);
    const body = await validateBody(req, feePaymentSchema);
    const { payment, replayed } = await createIdempotentFeePayment(tenant.schoolId, tenant.userId, body, req.headers.get("Idempotency-Key"));
    const safePayment = await studentContactReadRestricted(tenant) ? redactContactPhonesDeep(payment) : payment;
    if (replayed) return ApiResponse.success(safePayment, "Payment was already recorded.", 200);
    await studentActivityService.create({
      schoolId: tenant.schoolId,
      studentId: payment.studentEnrollment.studentId,
      enrollmentId: payment.studentEnrollmentId,
      performedByUserId: tenant.userId,
      type: "FEE_PAYMENT",
      title: "Fee payment recorded",
      description: `₹${Number(payment.amount).toLocaleString("en-IN")} received. Receipt: ${payment.receiptNo}.`,
      sourceType: "FEE_PAYMENT",
      sourceId: payment.id,
      metadata: { receiptNo: payment.receiptNo, amount: Number(payment.amount), paymentMode: payment.paymentMode },
    });
    await notifyFeePayment(payment.id, tenant.schoolId);
    const partialTerms = findPartialTermAllocations(
      payment.allocations.map((allocation) => ({
        id: allocation.studentFeeInstallmentId,
        name: allocation.studentFeeInstallment.name,
        payableAmount: Number(allocation.studentFeeInstallment.payableAmount),
        paidAmount: Number(allocation.studentFeeInstallment.paidAmount),
      })),
      payment.allocations.map((allocation) => ({
        studentFeeInstallmentId: allocation.studentFeeInstallmentId,
        amount: Number(allocation.amount),
      })),
    );
    await recordAuditLog({
      actor: tenant,
      module: "FEES",
      action: "COLLECT",
      entityType: "FEE_PAYMENT",
      entityId: payment.id,
      summary: `Collected ₹${Number(payment.amount).toLocaleString("en-IN")} for ${payment.studentEnrollment.student.fullName || payment.studentEnrollment.student.admissionNo}; receipt ${payment.receiptNo}.${partialTerms.length > 0 ? ` Partial payment (${partialTerms.map((term) => term.name).join(", ")}).` : ""}`,
      metadata: {
        receiptNo: payment.receiptNo,
        amount: Number(payment.amount),
        paymentMode: payment.paymentMode,
        partialTermPayment: partialTerms.length > 0,
        ...(partialTerms.length > 0
          ? {
              partialTerms: partialTerms.map((term) => term.name),
              remarks: payment.remarks,
            }
          : {}),
      },
    });
    return ApiResponse.success(
      safePayment,
      "Fee payment recorded successfully.",
      201,
    );
  });
}

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.FEE_READ);
    const { searchParams } = new URL(req.url);
    const sort = parseFeeColumnSort(searchParams, PAYMENT_SORT_COLUMNS);
    const search = searchParams.get("search")?.trim() || undefined;
    const paymentMode = searchParams.get("paymentMode") || undefined;
    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      searchParams.get("academicYearId"),
    );
    const installmentName = searchParams.get("installmentName") || undefined;
    const fromDate = searchParams.get("fromDate") || undefined;
    const toDate = searchParams.get("toDate") || undefined;
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize")) || 25));

    const where: Prisma.FeePaymentWhereInput = {
      schoolId: tenant.schoolId,
      status: { in: ["SUCCESS", "REFUNDED", "VOID"] },
      ...(paymentMode
        ? {
            paymentMode: paymentMode as
              | "CASH"
              | "UPI"
              | "CARD"
              | "BANK_TRANSFER",
          }
        : {}),
      ...(fromDate || toDate
        ? {
            paymentDate: {
              ...(fromDate
                ? { gte: new Date(`${fromDate}T00:00:00.000Z`) }
                : {}),
              ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
      ...(academicYearId ? { studentEnrollment: { academicYearId } } : {}),
      ...(installmentName ? { allocations: { some: { studentFeeInstallment: { name: installmentName } } } } : {}),
      ...(search
        ? {
            OR: [
              { receiptNo: { contains: search, mode: "insensitive" } },
              { studentEnrollment: { student: { archivedAdmissionNo: { contains: search, mode: "insensitive" } } } },
              {
                studentEnrollment: {
                  student: {
                    fullName: { contains: search, mode: "insensitive" },
                  },
                },
              },
              {
                studentEnrollment: {
                  student: {
                    admissionNo: { contains: search, mode: "insensitive" },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [payments, aggregate, total] = await Promise.all([
      prisma.feePayment.findMany({
        where,
        orderBy: paymentOrderBy(sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
        id: true,
        receiptNo: true,
        receiptContext: true,
        paymentDate: true,
        amount: true,
        paymentMode: true,
        referenceNo: true,
        remarks: true,
        status: true,
        studentEnrollment: {
          select: {
            student: {
              select: { id: true, fullName: true, admissionNo: true, archivedAdmissionNo: true },
            },
            class: { select: { name: true } },
            section: { select: { name: true } },
            academicYear: { select: { name: true } },
          },
        },
        _count: {
          select: { allocations: true },
        },
        cashfreeOrder: {
          select: {
            providerOrderId: true,
            refunds: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { status: true, refundArn: true, statusDescription: true },
            },
          },
        },
        },
      }),
      prisma.feePayment.aggregate({
        where: { ...where, status: "SUCCESS" },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.feePayment.count({ where }),
    ]);

    const rows = payments.map((payment) => {
      const e = payment.studentEnrollment;
      const identity = receiptIdentity(payment.receiptContext, { admissionNo: e.student.archivedAdmissionNo ?? e.student.admissionNo, studentName: e.student.fullName, className: e.class.name, sectionName: e.section.name, academicYearName: e.academicYear.name });
      return ({
      id: payment.id,
      receiptNo: payment.receiptNo,
      paymentDate: payment.paymentDate,
      amount: Number(payment.amount),
      paymentMode: payment.paymentMode,
      referenceNo: payment.referenceNo,
      remarks: payment.remarks,
      status: payment.status,
      student: {
        id: payment.studentEnrollment.student.id,
        fullName: identity.studentName,
        admissionNo: identity.admissionNo,
        class: identity.className,
        section: identity.sectionName,
      },
      allocationCount: payment._count.allocations,
      cashfree: payment.cashfreeOrder
        ? {
            orderId: payment.cashfreeOrder.providerOrderId,
            refundStatus: payment.cashfreeOrder.refunds[0]?.status ?? null,
            refundArn: payment.cashfreeOrder.refunds[0]?.refundArn ?? null,
            statusDescription: payment.cashfreeOrder.refunds[0]?.statusDescription ?? null,
          }
        : null,
      });
    });

    return ApiResponse.success({
      rows,
      summary: {
        paymentCount: aggregate._count._all,
        totalAmount: Number(aggregate._sum.amount ?? 0),
      },
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  });
}
