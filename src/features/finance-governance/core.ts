import { approveExportInTransaction } from "./export-core.ts";
import { Prisma, type PrismaClient } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";
import { buildClassSectionScopeWhere, isResourceInDataScope } from "../../lib/authorization/scopes.ts";
import { withTransactionRetry } from "../../lib/transaction-retry.ts";
import { FINANCIAL_KINDS, FINANCIAL_CONCESSION, requiresFinancialApproval, canDecideFinancialRequest } from "./policy.ts";

export type { FinanceActor } from "./access.ts";
import { liveActor, audit, type FinanceActor } from "./access.ts";
import { approveExpensePayroll } from "./expense-payroll-core.ts";
import { approvePaymentInTransaction } from "./payment-core.ts";
async function installment(tx: Prisma.TransactionClient, schoolId: string, id: string, member?: Awaited<ReturnType<typeof liveActor>>) {
  const enrollmentScope = member ? buildClassSectionScopeWhere(schoolId, resolveEffectivePermissions(member).dataScope, member) : {};
  const row = await tx.studentFeeInstallment.findFirst({
    where: { id, studentFeeItem: { studentFee: { schoolId, studentEnrollment: { ...enrollmentScope, schoolId, academicYear: { schoolId }, student: { schoolId }, class: { schoolId }, section: { class: { schoolId } } } } } },
    include: { studentFeeItem: { include: { studentFee: { include: { studentEnrollment: true } } } } },
  });
  if (!row) throw new ApiError(404, "Fee installment not found.");
  return row;
}


function assertInstallmentScope(member: Awaited<ReturnType<typeof liveActor>>, row: Awaited<ReturnType<typeof installment>>) {
  const enrollment = row.studentFeeItem.studentFee.studentEnrollment;
  if (!isResourceInDataScope(resolveEffectivePermissions(member).dataScope, { schoolId: member.schoolId, userId: member.userId }, {
    schoolId: member.schoolId, classId: enrollment.classId, sectionId: enrollment.sectionId,
    academicYearId: enrollment.academicYearId, studentId: enrollment.studentId,
  })) throw new ApiError(403, "Installment is outside your authorized data scope.");
}

async function applyConcession(tx: Prisma.TransactionClient, actor: FinanceActor, row: Awaited<ReturnType<typeof installment>>, concession: number) {
  const amount = row.amount;
  const paidAmount = row.paidAmount;
  const discount = new Prisma.Decimal(concession);
  const rteWaiver = row.rteWaiver.gt(0) ? Prisma.Decimal.max(amount.minus(discount), 0) : new Prisma.Decimal(0);
  const payableAmount = amount.minus(rteWaiver).minus(discount);
  if (discount.gt(amount) || paidAmount.gt(payableAmount)) throw new ApiError(409, "Concession conflicts with the current installment balance.");
  const status = payableAmount.isZero() ? "WAIVED" : paidAmount.gte(payableAmount) ? "PAID" : paidAmount.gt(0) ? "PARTIAL" : "PENDING";
  const saved = await tx.studentFeeInstallment.update({ where: { id: row.id }, data: { concession, rteWaiver, payableAmount, status } });
  const totals = await tx.studentFeeInstallment.aggregate({ where: { studentFeeItemId: row.studentFeeItemId }, _sum: { concession: true, rteWaiver: true, payableAmount: true } });
  await tx.studentFeeItem.update({ where: { id: row.studentFeeItemId }, data: {
    concession: totals._sum.concession ?? 0, rteWaiver: totals._sum.rteWaiver ?? 0, finalAmount: totals._sum.payableAmount ?? 0,
  } });
  const enrollment = row.studentFeeItem.studentFee.studentEnrollment;
  await tx.studentActivity.create({ data: {
    schoolId: actor.schoolId, studentId: enrollment.studentId, enrollmentId: enrollment.id,
    performedByUserId: actor.userId, type: "FEE_CONCESSION", title: "Fee concession updated",
    description: "Fee concession updated through financial governance.",
    metadata: { installmentId: row.id, previousConcession: Number(row.concession), concession },
  } });
  return saved;
}

// Inject the existing retry wrapper in production; isolated tests use their own client.
export function createFinanceGovernanceService(db: Pick<PrismaClient, "$transaction">) {
  async function transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    return withTransactionRetry(() => db.$transaction(fn, { isolationLevel: "Serializable" }));
  }
  return {
    async list(actor: FinanceActor) {
      return transaction(async tx => {
        const member = await liveActor(tx, actor, undefined, "ANY");
        if (!["SCHOOL_ADMIN", "ACCOUNTANT"].includes(member.role)) throw new ApiError(403, "School financial access required.");
        const effective = resolveEffectivePermissions(member);
        const fees = effective.modulePermissions.includes("FEES:MANAGE") && effective.actionPermissions.includes("FEES:UPDATE");
        const payroll = effective.modulePermissions.includes("STAFF:MANAGE") && effective.actionPermissions.includes("STAFF:UPDATE");
        const where = { schoolId: actor.schoolId, kind: { in: [...FINANCIAL_KINDS].filter(kind => kind === "FINANCIAL_PAYROLL" ? payroll : fees) }, ...(member.role === "ACCOUNTANT" ? { makerUserId: actor.userId } : {}) };
        const pending = await tx.governanceRequest.findMany({ where: { ...where, status: "PENDING" }, include: { cashfreeRefunds: { select: { status: true } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 100 });
        const resolved = pending.length === 100 ? [] : await tx.governanceRequest.findMany({
          where: { ...where, status: { not: "PENDING" } },
          include: { cashfreeRefunds: { select: { status: true } } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 - pending.length,
        });
        const requests = [...pending, ...resolved];
        const scope = effective.dataScope;
        if (scope.level === "SCHOOL") return requests;
        const ids = requests.map(request => request.entityId);
        const enrollmentScope = buildClassSectionScopeWhere(actor.schoolId, scope, { schoolId: actor.schoolId, userId: actor.userId });
        const [payments, installments] = await Promise.all([
          tx.feePayment.findMany({ where: { id: { in: ids }, schoolId: actor.schoolId, studentEnrollment: enrollmentScope }, select: { id: true } }),
          tx.studentFeeInstallment.findMany({ where: { id: { in: ids }, studentFeeItem: { studentFee: { schoolId: actor.schoolId, studentEnrollment: enrollmentScope } } }, select: { id: true } }),
        ]);
        const allowedPayments = new Set(payments.map(row => row.id));
        const allowedInstallments = new Set(installments.map(row => row.id));
        return requests.filter(request => request.kind === FINANCIAL_CONCESSION ? allowedInstallments.has(request.entityId) : ["FINANCIAL_REFUND", "FINANCIAL_REVERSAL"].includes(request.kind) && allowedPayments.has(request.entityId));

      });
    },
    async savePolicy(actor: FinanceActor, input: { enabled: boolean; threshold: number }) {
      if (!Number.isFinite(input.threshold) || input.threshold < 0 || input.threshold > 9999999999.99 || new Prisma.Decimal(input.threshold).decimalPlaces() > 2) throw new ApiError(400, "Invalid financial threshold.");
      return transaction(async tx => {
        const member = await liveActor(tx, actor);
        if (member.role !== "SCHOOL_ADMIN") throw new ApiError(403, "School administrator required.");
        if (await tx.governanceRequest.count({ where: { schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION, status: "PENDING" } })) throw new ApiError(409, "Resolve pending financial requests before changing policy.");
        const previous = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION } } });
        const policy = await tx.governancePolicy.upsert({
          where: { schoolId_kind: { schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION } },
          create: { schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION, ...input }, update: input,
        });
        await audit(tx, actor, member.role, "FINANCIAL_POLICY_UPDATED", policy.id, { previous: previous ? { enabled: previous.enabled, threshold: String(previous.threshold) } : null, updated: input });
        return policy;
      });
    },
    async submitConcession(actor: FinanceActor, id: string, concession: number) {
      if (!Number.isFinite(concession) || concession < 0 || concession > 9999999999.99 || new Prisma.Decimal(concession).decimalPlaces() > 2) throw new ApiError(400, "Enter a nonnegative monetary amount with at most two decimal places.");
      return transaction(async tx => {
        const member = await liveActor(tx, actor, "fees/collection");
        const row = await installment(tx, actor.schoolId, id, member);
        assertInstallmentScope(member, row);
        if (concession > Number(row.amount)) throw new ApiError(400, "Concession exceeds installment amount.");
        const policy = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION } } });
        if (!requiresFinancialApproval(member.role, policy?.enabled ?? false, concession, Number(policy?.threshold ?? 0))) {
          const saved = await applyConcession(tx, actor, row, concession);
          await audit(tx, actor, member.role, "CONCESSION_APPLIED", id);
          return { pending: false as const, installment: saved };
        }
        const pendingKey = `${FINANCIAL_CONCESSION}:${id}`;
        const existing = await tx.governanceRequest.findUnique({ where: { schoolId_pendingKey: { schoolId: actor.schoolId, pendingKey } } });
        if (existing) {
          const payload = existing.financialPayload as { concession?: number } | null;
          if (existing.makerUserId !== actor.userId || payload?.concession !== concession) throw new ApiError(409, "An approval request already exists for this installment.");
          return { pending: true as const, request: existing };
        }
        const request = await tx.governanceRequest.create({ data: {
          schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION, entityId: id, entityLabel: "Fee concession",
          entityRevision: row.updatedAt, makerUserId: actor.userId, makerName: "School finance staff",
          checkerUserId: policy?.checkerUserId, pendingKey, dueAt: new Date(Date.now() + (policy?.dueHours ?? 24) * 3600000),
          financialPayload: { concession },
        } });
        await audit(tx, actor, member.role, "CONCESSION_REQUESTED", request.id);
        return { pending: true as const, request };
      });
    },
    async decide(actor: FinanceActor, id: string, decision: "APPROVED" | "REJECTED" | "CANCELLED") {
      return transaction(async tx => {
        const member = await liveActor(tx, actor, undefined, "ANY");
        const request = await tx.governanceRequest.findFirst({ where: { id, schoolId: actor.schoolId, kind: { in: [...FINANCIAL_KINDS] } } });
        if (!request) throw new ApiError(404, "Financial request not found.");
        if (decision === "CANCELLED" ? !(request.makerUserId === actor.userId || member.role === "SCHOOL_ADMIN") : !canDecideFinancialRequest(member.role, actor.userId, request.makerUserId) || (request.checkerUserId && request.checkerUserId !== actor.userId)) throw new ApiError(403, "An independent authorized school administrator must decide this request.");
        if (request.status !== "PENDING" || (decision === "APPROVED" && request.dueAt <= new Date())) throw new ApiError(409, "Request is already decided or expired.");
        if (decision === "APPROVED" && ["FINANCIAL_REFUND", "FINANCIAL_REVERSAL"].includes(request.kind)) {
          await approvePaymentInTransaction(tx, actor, member, request);
        }
        if (decision === "APPROVED" && request.kind === "FINANCIAL_EXPORT") await approveExportInTransaction(tx, actor, request);
        if (decision === "APPROVED" && ["FINANCIAL_EXPENSE", "FINANCIAL_EXPENSE_VOID", "FINANCIAL_PAYROLL"].includes(request.kind)) await approveExpensePayroll(tx, actor, request);
        if (decision === "APPROVED" && request.kind === FINANCIAL_CONCESSION) {
          const maker = await liveActor(tx, { schoolId: actor.schoolId, userId: request.makerUserId }, "fees/collection");
          await liveActor(tx, actor, "fees/collection");
          const row = await installment(tx, actor.schoolId, request.entityId, maker);
          assertInstallmentScope(maker, row);
          assertInstallmentScope(member, row);
          if (row.updatedAt.getTime() !== request.entityRevision.getTime()) throw new ApiError(409, "Installment changed; reject this request and submit a new one.");
          const payload = request.financialPayload as { concession?: unknown } | null;
          if (typeof payload?.concession !== "number" || !Number.isFinite(payload.concession) || payload.concession < 0) throw new ApiError(409, "Invalid approval payload.");
          await applyConcession(tx, actor, row, payload.concession);
        }
        const changed = await tx.governanceRequest.updateMany({ where: { id, schoolId: actor.schoolId, status: "PENDING" }, data: {
          status: decision, pendingKey: null,
          decisionUserId: actor.userId, decisionName: "School finance approver", decidedAt: new Date(),
        } });
        if (changed.count !== 1) throw new ApiError(409, "Request already decided.");
        await audit(tx, actor, member.role, decision, id);
        return { id, status: decision, kind: request.kind, entityId: request.entityId };
      });
    },
  };
}
