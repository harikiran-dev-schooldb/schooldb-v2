import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient, GovernanceRequest } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { withTransactionRetry } from "../../lib/transaction-retry.ts";
import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";
import { buildClassSectionScopeWhere, isResourceInDataScope } from "../../lib/authorization/scopes.ts";
import { reversePaymentInTransaction } from "../fee-payments/reversal-core.ts";
import { liveActor, audit, type FinanceActor } from "./access.ts";
import { FINANCIAL_REFUND, FINANCIAL_REVERSAL } from "./policy.ts";

async function paymentForSchool(tx: Prisma.TransactionClient, actor: FinanceActor, id: string, member?: Awaited<ReturnType<typeof liveActor>>) {
  const enrollmentScope = member ? buildClassSectionScopeWhere(actor.schoolId, resolveEffectivePermissions(member).dataScope, member) : {};
  const payment = await tx.feePayment.findFirst({
    where: { id, schoolId: actor.schoolId, studentEnrollment: { ...enrollmentScope, schoolId: actor.schoolId, academicYear: { schoolId: actor.schoolId }, student: { schoolId: actor.schoolId }, class: { schoolId: actor.schoolId }, section: { class: { schoolId: actor.schoolId } } } },
    include: { studentEnrollment: true, cashfreeOrder: true, cashfreeRefunds: true },
  });
  if (!payment) throw new ApiError(404, "Payment not found.");
  return payment;
}
function scope(member: Awaited<ReturnType<typeof liveActor>>, payment: Awaited<ReturnType<typeof paymentForSchool>>) {
  const enrollment = payment.studentEnrollment;
  if (!isResourceInDataScope(resolveEffectivePermissions(member).dataScope, member, {
    schoolId: member.schoolId, classId: enrollment.classId, sectionId: enrollment.sectionId,
    academicYearId: enrollment.academicYearId, studentId: enrollment.studentId,
  })) throw new ApiError(403, "Payment is outside your authorized data scope.");
}
function reasonFrom(request: GovernanceRequest) {
  const payload = request.financialPayload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || typeof payload.reason !== "string" || payload.reason.trim().length < 3 || payload.reason.length > 500) throw new ApiError(409, "Financial request requires review.");
  return payload.reason;
}

export async function approvePaymentInTransaction(tx: Prisma.TransactionClient, actor: FinanceActor, member: Awaited<ReturnType<typeof liveActor>>, request: GovernanceRequest) {
  await liveActor(tx, actor, "fees/payments");
  const maker = await liveActor(tx, { schoolId: actor.schoolId, userId: request.makerUserId }, "fees/payments");
  const payment = await paymentForSchool(tx, actor, request.entityId, maker);
  scope(member, payment);
  scope(maker, payment);
  if (payment.status !== "SUCCESS" || payment.updatedAt.getTime() !== request.entityRevision.getTime()) throw new ApiError(409, "Payment changed; reject and resubmit the request.");
  const reason = reasonFrom(request);
  if (request.kind === FINANCIAL_REFUND) {
    const order = payment.cashfreeOrder;
    if (!order || order.schoolId !== actor.schoolId || order.studentEnrollmentId !== payment.studentEnrollmentId || order.gateway !== "CASHFREE" || order.status !== "PAID" || !order.amount.equals(payment.amount) || payment.cashfreeRefunds.some(r => r.status === "PENDING" || r.status === "SUCCESS")) throw new ApiError(409, "Refund requires reconciliation before approval.");
    await tx.cashfreeRefund.create({ data: {
      schoolId: actor.schoolId, orderId: order.id, feePaymentId: payment.id,
      approvalRequestId: request.id, providerRefundId: `REF-${request.id}`,
      amount: payment.amount, reason, initiatedByUserId: request.makerUserId,
    } });
    // Existing PENDING refund record is the durable command. No network call here.
  } else if (request.kind === FINANCIAL_REVERSAL) {
    if (payment.cashfreeOrder || payment.cashfreeRefunds.length) throw new ApiError(409, "Gateway payments must use the refund workflow.");
    await reversePaymentInTransaction(tx, actor.schoolId, payment.id, reason, actor.userId, "VOID");
    await tx.studentActivity.create({ data: {
      schoolId: actor.schoolId, studentId: payment.studentEnrollment.studentId,
      enrollmentId: payment.studentEnrollmentId, performedByUserId: actor.userId,
      type: "FEE_PAYMENT_VOIDED", title: "Fee payment reversed",
      description: `${payment.receiptNo}: ${reason}`, sourceType: "FEE_PAYMENT_VOID", sourceId: payment.id,
      metadata: { approvalRequestId: request.id },
    } });
  } else throw new ApiError(400, "Unsupported financial operation.");
}

export function createPaymentGovernanceService(db: Pick<PrismaClient, "$transaction">) {
  const transaction = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => withTransactionRetry(() => db.$transaction(fn, { isolationLevel: "Serializable" }));
  return {
    async submitPayment(actor: FinanceActor, id: string, reason: string) {
      reason = reason.trim();
      if (reason.length < 3 || reason.length > 500) throw new ApiError(400, "Enter a payment adjustment reason between 3 and 500 characters.");
      const execute = () => transaction(async tx => {
        const member = await liveActor(tx, actor, "fees/payments");
        const payment = await paymentForSchool(tx, actor, id, member);
        scope(member, payment);
        if (payment.status !== "SUCCESS") throw new ApiError(409, "Only successful payments can be adjusted.");
        const kind = payment.cashfreeOrder ? FINANCIAL_REFUND : FINANCIAL_REVERSAL;
        if (payment.cashfreeRefunds.some(r => r.status === "PENDING" || r.status === "SUCCESS")) throw new ApiError(409, "A refund already exists; use the approval inbox or reconcile the payment.");
        const pendingKey = `FINANCIAL_PAYMENT:${id}`;
        const existing = await tx.governanceRequest.findUnique({ where: { schoolId_pendingKey: { schoolId: actor.schoolId, pendingKey } } });
        if (existing) {
          if (existing.makerUserId !== actor.userId || reasonFrom(existing) !== reason) throw new ApiError(409, "A payment adjustment request already exists.");
          return existing;
        }
        const request = await tx.governanceRequest.create({ data: {
          schoolId: actor.schoolId, kind, entityId: id, entityLabel: `${kind === FINANCIAL_REFUND ? "Refund" : "Payment reversal"} ${payment.receiptNo}`,
          entityRevision: payment.updatedAt, makerUserId: actor.userId, makerName: "School finance staff",
          pendingKey, dueAt: new Date(Date.now() + 24 * 3600000), financialPayload: { reason, amount: Number(payment.amount) },
        } });
        await audit(tx, actor, member.role, "PAYMENT_ADJUSTMENT_REQUESTED", request.id);
        return request;
      });
      try { return await execute(); }
      catch (error) {
        if (typeof error === "object" && error && "code" in error && error.code === "P2002") return execute();
        throw error;
      }
    },
    async claimRefund(actor: FinanceActor, requestId: string) {
      return transaction(async tx => {
        const member = await liveActor(tx, actor, "fees/payments");
        if (!["SCHOOL_ADMIN", "ACCOUNTANT"].includes(member.role)) throw new ApiError(403, "School finance staff required.");
        const request = await tx.governanceRequest.findFirst({ where: { id: requestId, schoolId: actor.schoolId, kind: FINANCIAL_REFUND, status: "APPROVED" } });
        if (!request || !request.decisionUserId || request.decisionUserId === request.makerUserId) throw new ApiError(403, "Independent refund approval required.");
        const maker = await liveActor(tx, { ...actor, userId: request.makerUserId }, "fees/payments");
        const approver = await liveActor(tx, { ...actor, userId: request.decisionUserId }, "fees/payments");
        if (approver.role !== "SCHOOL_ADMIN") throw new ApiError(403, "Refund approver no longer authorized.");
        const payment = await paymentForSchool(tx, actor, request.entityId, member);
        for (const staff of [member, maker, approver]) scope(staff, payment);
        const refund = await tx.cashfreeRefund.findUnique({ where: { approvalRequestId: request.id }, include: { order: true } });
        if (!refund || refund.schoolId !== actor.schoolId || refund.feePaymentId !== payment.id || refund.order.schoolId !== actor.schoolId) throw new ApiError(409, "Refund requires review.");
        if (refund.status === "SUCCESS") return { completed: true as const, refund };
        if (payment.status !== "SUCCESS" || payment.updatedAt.getTime() !== request.entityRevision.getTime() || refund.status !== "PENDING") throw new ApiError(409, "Reconcile this refund before retrying.");
        if (refund.dispatchLeaseUntil && refund.dispatchLeaseUntil > new Date()) throw new ApiError(409, "Refund dispatch is already in progress.");
        const token = randomUUID();
        await tx.cashfreeRefund.update({ where: { id: refund.id }, data: { dispatchToken: token, dispatchLeaseUntil: new Date(Date.now() + 120000) } });
        await audit(tx, actor, member.role, "REFUND_DISPATCH_STARTED", request.id);
        return { completed: false as const, refund, token };
      });
    },
    async releaseRefund(schoolId: string, refundId: string, token: string, outcome: "RETURNED" | "UNCERTAIN" = "RETURNED") {
      return transaction(async tx => {
        const changed = await tx.cashfreeRefund.updateMany({ where: { id: refundId, schoolId, dispatchToken: token }, data: { dispatchToken: null, dispatchLeaseUntil: null } });
        if (changed.count === 1) {
          const refund = await tx.cashfreeRefund.findUniqueOrThrow({ where: { id: refundId } });
          await tx.auditLog.create({ data: {
            schoolId, actorUserId: null, actorName: "Refund dispatch", actorRole: "SYSTEM",
            module: "FEES", action: `REFUND_DISPATCH_${outcome}`, entityType: "FINANCIAL_APPROVAL",
            entityId: refund.approvalRequestId, summary: outcome === "UNCERTAIN" ? "Refund dispatch outcome uncertain; reconcile before retrying." : "Refund dispatch returned provider state.",
            metadata: { refundId: refund.id, status: refund.status },
          } });
        }
        return changed;
      });
    },
  };
}
