import { z } from "zod";
import { requireTenant } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ reason: z.string().trim().min(5).max(500), expectedOutstandingPaise: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), confirm: z.literal(true) }).strict();
const paise = (value: { toString(): string }) => Math.round(Number(value.toString()) * 100);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!canManageSchoolPrivacy(actor) || !hasModuleAccess(actor, "ADMISSIONS", "MANAGE") || !hasModuleAccess(actor, "FEES", "MANAGE") || !isRouteAllowed(actor.school, "admissions") || !isRouteAllowed(actor.school, "fees/payments")) throw new ApiError(403, "Principal or Super Admin with admissions and fees access required.");
    const { id } = await params;
    const input = schema.parse(await request.json());
    const result = await runSerializableTransaction(async tx => {
      const event = await tx.studentActivity.findFirst({ where: { id, schoolId: actor.schoolId, type: "STATUS_CHANGED", sourceType: "ADMISSION_CANCELLATION" }, select: { id: true, studentId: true, enrollmentId: true, metadata: true, student: { select: { status: true } } } });
      if (!event || !event.enrollmentId || event.student.status !== "INACTIVE") throw new ApiError(409, "Current cancelled admission not found.");
      const latest = await tx.studentActivity.findFirst({ where: { schoolId: actor.schoolId, studentId: event.studentId, type: "STATUS_CHANGED" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true } });
      if (latest?.id !== event.id) throw new ApiError(409, "Student status has changed since this cancellation.");
      const meta = event.metadata;
      const ids = meta && typeof meta === "object" && !Array.isArray(meta) && Array.isArray(meta.feeAssignmentIds) ? meta.feeAssignmentIds.filter((value): value is string => typeof value === "string") : [];
      if (!ids.length) throw new ApiError(409, "No recorded fee assignments to settle.");
      const enrollment = await tx.studentEnrollment.findFirst({ where: { id: event.enrollmentId, schoolId: actor.schoolId, studentId: event.studentId, active: false }, select: { id: true } });
      if (!enrollment) throw new ApiError(409, "Enrollment is no longer closed.");
      const [orders, submissions, activeEnrollments, rows] = await Promise.all([
        tx.cashfreePaymentOrder.count({ where: { schoolId: actor.schoolId, studentEnrollmentId: enrollment.id, feePaymentId: null, status: { in: ["CREATED", "ACTIVE", "REVIEW_REQUIRED"] } } }),
        tx.directUpiPaymentSubmission.count({ where: { schoolId: actor.schoolId, studentEnrollmentId: enrollment.id, status: "PENDING" } }),
        tx.studentEnrollment.count({ where: { schoolId: actor.schoolId, studentId: event.studentId, active: true } }),
        tx.studentFeeInstallment.findMany({ where: { studentFeeItem: { studentFee: { schoolId: actor.schoolId, studentEnrollmentId: enrollment.id, id: { in: ids }, active: false } } }, select: { id: true, studentFeeItemId: true, amount: true, concession: true, rteWaiver: true, payableAmount: true, paidAmount: true }, take: 1001 }),
      ]);
      if (orders || submissions || activeEnrollments || rows.length > 1000) throw new ApiError(409, "Resolve pending payments, active enrollments or oversized settlements before continuing.");
      if (rows.some(row => paise(row.amount) - paise(row.concession) - paise(row.rteWaiver) !== paise(row.payableAmount) || paise(row.paidAmount) > paise(row.payableAmount) || paise(row.paidAmount) < 0)) throw new ApiError(409, "Fee ledger needs reconciliation before settlement.");
      const total = rows.reduce((sum, row) => sum + paise(row.payableAmount) - paise(row.paidAmount), 0);
      if (total <= 0 || total !== input.expectedOutstandingPaise) throw new ApiError(409, "Balance changed. Reload and review before approving.");
      const affected = rows.filter(row => paise(row.payableAmount) > paise(row.paidAmount));
      for (const row of affected) {
        const waiver = row.payableAmount.minus(row.paidAmount);
        await tx.studentFeeInstallment.update({ where: { id: row.id }, data: { concession: row.concession.plus(waiver), payableAmount: row.paidAmount, status: paise(row.paidAmount) > 0 ? "PAID" : "WAIVED" } });
      }
      for (const itemId of new Set(affected.map(row => row.studentFeeItemId))) {
        const totals = await tx.studentFeeInstallment.aggregate({ where: { studentFeeItemId: itemId }, _sum: { concession: true, rteWaiver: true, payableAmount: true } });
        await tx.studentFeeItem.update({ where: { id: itemId }, data: { concession: totals._sum.concession ?? 0, rteWaiver: totals._sum.rteWaiver ?? 0, finalAmount: totals._sum.payableAmount ?? 0 } });
      }
      await writeAuditLog(tx, { actor, module: "FEES", action: "CORRECT", entityType: "ADMISSION_CANCELLATION_SETTLEMENT", entityId: event.id, summary: "Approved waiver of remaining cancelled-admission balance; payments retained.", metadata: { reason: input.reason, enrollmentId: enrollment.id, waivedPaise: total, installments: affected.map(row => ({ id: row.id, previousConcession: row.concession.toString(), previousPayable: row.payableAmount.toString(), retainedPaid: row.paidAmount.toString() })) } });
      return { waivedPaise: total };
    });
    return ApiResponse.success(result, "Outstanding balance waived; no refund or payment changes.");
  });
}
