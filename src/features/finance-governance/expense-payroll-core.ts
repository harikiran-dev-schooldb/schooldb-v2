import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient, GovernanceRequest } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { withTransactionRetry } from "../../lib/transaction-retry.ts";
import { liveActor, audit, type FinanceActor } from "./access.ts";
import { expenseInputSchema } from "../expenses/schema.ts";
import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";

export const EXPENSE_POST = "FINANCIAL_EXPENSE";
export const EXPENSE_VOID = "FINANCIAL_EXPENSE_VOID";
export const PAYROLL_PAYMENT = "FINANCIAL_PAYROLL";
export const EXPENSE_POLICY = "FINANCIAL_EXPENSE_POLICY";
const payrollInput = z.object({ entryId: z.string().min(1), paymentMode: z.string().trim().min(2).max(40), paymentRef: z.string().trim().max(120).optional().nullable() });

function objectPayload(request: GovernanceRequest) {
  const payload = request.financialPayload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new ApiError(409, "Invalid financial request.");
  return payload;
}
async function schoolFinance(tx: Prisma.TransactionClient, actor: FinanceActor, route = "expenses") {
  const member = await liveActor(tx, actor, route, route === "staff-operations" ? "STAFF" : "FEES");
  if (!["SCHOOL_ADMIN", "ACCOUNTANT"].includes(member.role) || resolveEffectivePermissions(member).dataScope.level !== "SCHOOL") throw new ApiError(403, "School-wide financial management access required.");
  return member;
}
export async function approveExpensePayroll(tx: Prisma.TransactionClient, actor: FinanceActor, request: GovernanceRequest) {
  const route = request.kind === PAYROLL_PAYMENT ? "staff-operations" : "expenses";
  await schoolFinance(tx, actor, route);
  await schoolFinance(tx, { ...actor, userId: request.makerUserId }, route);
  const payload = objectPayload(request);
  if (request.kind === EXPENSE_POST) {
    const input = expenseInputSchema.parse({ ...payload, amount: String(payload.amount), vendor: payload.vendor ?? "", referenceNo: payload.referenceNo ?? "", remarks: payload.remarks ?? "" });
    await tx.expense.create({ data: { ...input, expenseDate: new Date(`${input.expenseDate}T00:00:00.000Z`), id: request.entityId, schoolId: actor.schoolId, recordedBy: request.makerUserId } });
  } else if (request.kind === EXPENSE_VOID) {
    const row = await tx.expense.findFirst({ where: { id: request.entityId, schoolId: actor.schoolId, status: "POSTED" } });
    if (!row || row.updatedAt.getTime() !== request.entityRevision.getTime()) throw new ApiError(409, "Expense changed; reject and resubmit.");
    const reason = z.string().trim().min(3).max(500).parse(payload.reason);
    await tx.expense.update({ where: { id: row.id }, data: { status: "VOID", voidReason: reason, voidedAt: new Date(), voidedBy: actor.userId } });
  } else if (request.kind === PAYROLL_PAYMENT) {
    const input = payrollInput.parse(payload);
    const row = await tx.payrollEntry.findFirst({ where: { id: request.entityId, schoolId: actor.schoolId, payrollRun: { schoolId: actor.schoolId }, teacher: { schoolId: actor.schoolId } } });
    if (!row || row.paymentStatus === "PAID" || row.updatedAt.getTime() !== request.entityRevision.getTime()) throw new ApiError(409, "Payroll entry changed; reject and resubmit.");
    await tx.payrollEntry.update({ where: { id: row.id }, data: { paymentStatus: "PAID", paymentMode: input.paymentMode, paymentRef: input.paymentRef, paidAt: new Date() } });
    if (!(await tx.payrollEntry.count({ where: { schoolId: actor.schoolId, payrollRunId: row.payrollRunId, paymentStatus: { not: "PAID" } } }))) await tx.payrollRun.update({ where: { id: row.payrollRunId }, data: { status: "PAID", paidAt: new Date() } });
  } else throw new ApiError(400, "Unsupported financial operation.");
}

export function createExpensePayrollService(db: Pick<PrismaClient, "$transaction">) {
  const transaction = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => withTransactionRetry(() => db.$transaction(fn, { isolationLevel: "Serializable", timeout: 30000 }));
  async function queue(tx: Prisma.TransactionClient, actor: FinanceActor, kind: string, entityId: string, revision: Date, payload: Prisma.InputJsonObject, label: string, actorRole: string) {
    const pendingKey = `${kind}:${entityId}`;
    const existing = await tx.governanceRequest.findUnique({ where: { schoolId_pendingKey: { schoolId: actor.schoolId, pendingKey } } });
    if (existing) {
      if (existing.makerUserId !== actor.userId || JSON.stringify(existing.financialPayload) !== JSON.stringify(payload)) {
        // JSONB may reorder object keys; compare canonical entries instead.
        const canonical = (value: unknown) => JSON.stringify(value, Object.keys(value as object).sort());
        if (existing.makerUserId !== actor.userId || canonical(existing.financialPayload) !== canonical(payload)) throw new ApiError(409, "An approval request already exists.");
      }
      return { approvalRequired: true as const, requestId: existing.id };
    }
    const request = await tx.governanceRequest.create({ data: {
      schoolId: actor.schoolId, kind, entityId, entityLabel: label, entityRevision: revision,
      makerUserId: actor.userId, makerName: "School finance staff", pendingKey, financialPayload: payload,
      dueAt: new Date(Date.now() + 86400000),
    } });
    await audit(tx, actor, actorRole, "FINANCIAL_REQUESTED", request.id);
    return { approvalRequired: true as const, requestId: request.id };
  }
  return {
    async importExpenses(actor: FinanceActor, rows: Record<string, string>[], key: string) {
      z.string().uuid().parse(key);
      if (!rows.length || rows.length > 1000) throw new ApiError(400, "Expense imports require 1–1,000 rows.");
      const normalized = rows.map(row => expenseInputSchema.parse({ ...row, vendor: row.vendor ?? "", referenceNo: row.referenceNo ?? "", remarks: row.remarks ?? "" }));
      const scope = `expense-import:${createHash("sha256").update(JSON.stringify(normalized)).digest("hex")}`;
      const execute = () => transaction(async tx => {
        const member = await schoolFinance(tx, actor);
        const receipt = await tx.offlineMutationReceipt.findUnique({ where: { id: key } });
        if (receipt) {
          if (receipt.schoolId !== actor.schoolId || receipt.userId !== actor.userId || receipt.scope !== scope || receipt.status !== "COMPLETED") throw new ApiError(409, "Import request identity is already in use.");
          return z.object({ created: z.literal(0), requested: z.number().int().positive(), approvalRequired: z.literal(true), requestIds: z.array(z.string()) }).parse(receipt.result);
        }
        await tx.offlineMutationReceipt.create({ data: { id: key, schoolId: actor.schoolId, userId: actor.userId, scope } });
        const requestIds = normalized.map((_, index) => `expense-request-${key}-${index}`);
        await tx.governanceRequest.createMany({ data: normalized.map((input, index) => ({
          id: requestIds[index], schoolId: actor.schoolId, kind: EXPENSE_POST,
          entityId: `expense-import-${key}-${index}`, entityLabel: "Imported expense", entityRevision: new Date(0),
          makerUserId: actor.userId, makerName: "School finance staff", pendingKey: `${EXPENSE_POST}:expense-import-${key}-${index}`,
          financialPayload: input, dueAt: new Date(Date.now() + 86400000),
        })) });
        const result = { created: 0 as const, requested: requestIds.length, approvalRequired: true as const, requestIds };
        await tx.offlineMutationReceipt.update({ where: { id: key }, data: { status: "COMPLETED", result, completedAt: new Date() } });
        await tx.auditLog.create({ data: { schoolId: actor.schoolId, actorUserId: actor.userId, actorRole: member.role, actorName: "School finance staff", module: "SYSTEM", action: "IMPORT", entityType: "expenses", summary: "Bulk expenses queued for independent approval.", metadata: { bulkAdmin: true, kind: "expenses", requested: requestIds.length, rollbackAvailable: false } } });
        return result;
      });
      try { return await execute(); } catch (error) { if (typeof error === "object" && error && "code" in error && error.code === "P2002") return execute(); throw error; }
    },
    async submitExpense(actor: FinanceActor, raw: unknown, key: string) {
      const input = expenseInputSchema.parse(raw);
      z.string().uuid().parse(key);
      return transaction(async tx => {
        const member = await schoolFinance(tx, actor);
        // The explicit UUID remains the identity after approval/rejection as well as while pending.
        const entityId = `expense-${key}`;
        const previous = await tx.governanceRequest.findFirst({ where: { schoolId: actor.schoolId, kind: EXPENSE_POST, entityId } });
        if (previous) {
          const same = JSON.stringify(previous.financialPayload, Object.keys(previous.financialPayload as object).sort()) === JSON.stringify(input, Object.keys(input).sort());
          if (previous.makerUserId !== actor.userId || !same) throw new ApiError(409, "Expense request key is already in use.");
          if (!["PENDING", "APPROVED"].includes(previous.status)) throw new ApiError(409, "Expense request was rejected or cancelled. Correct it with a new request identity.");
          return { approvalRequired: previous.status === "PENDING", requestId: previous.id };
        }
        const posted = await tx.expense.findFirst({ where: { id: entityId, schoolId: actor.schoolId } });
        if (posted) {
          const previousInput = { category: posted.category, description: posted.description, vendor: posted.vendor, amount: Number(posted.amount), expenseDate: posted.expenseDate.toISOString().slice(0,10), paymentMode: posted.paymentMode, referenceNo: posted.referenceNo, remarks: posted.remarks };
          if (posted.recordedBy !== actor.userId || posted.status !== "POSTED" || JSON.stringify(previousInput, Object.keys(previousInput).sort()) !== JSON.stringify(input, Object.keys(input).sort())) throw new ApiError(409, "Expense request identity is already in use.");
          return { approvalRequired: false, requestId: posted.id };
        }
        const policy = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPENSE_POLICY } } });
        // Small schools can explicitly authorize routine postings below a logged threshold.
        // Without an explicit policy, approval is required for everybody.
        if (member.role === "SCHOOL_ADMIN" && policy && !policy.enabled && input.amount < Number(policy.threshold) && input.category !== "SALARIES") {
          await tx.expense.create({ data: { ...input, id: entityId, schoolId: actor.schoolId, recordedBy: actor.userId, expenseDate: new Date(`${input.expenseDate}T00:00:00.000Z`) } });
          await audit(tx, actor, member.role, "EXPENSE_POLICY_POSTED", entityId, { policyId: policy.id, threshold: String(policy.threshold), amount: input.amount });
          return { approvalRequired: false, requestId: entityId };
        }
        return queue(tx, actor, EXPENSE_POST, entityId, new Date(0), input, input.category === "SALARIES" ? "Salary expense" : "Expense posting", member.role);
      });
    },
    async submitExpenseVoid(actor: FinanceActor, id: string, reason: string) {
      z.string().trim().min(3).max(500).parse(reason);
      return transaction(async tx => {
        const member = await schoolFinance(tx, actor);
        const row = await tx.expense.findFirst({ where: { id, schoolId: actor.schoolId, status: "POSTED" } });
        if (!row) throw new ApiError(404, "Posted expense not found.");
        return queue(tx, actor, EXPENSE_VOID, row.id, row.updatedAt, { reason, amount: Number(row.amount) }, "Expense reversal", member.role);
      });
    },
    async submitPayrollPayment(actor: FinanceActor, raw: unknown) {
      const input = payrollInput.parse(raw);
      return transaction(async tx => {
        const member = await schoolFinance(tx, actor, "staff-operations");
        const row = await tx.payrollEntry.findFirst({ where: { id: input.entryId, schoolId: actor.schoolId, payrollRun: { schoolId: actor.schoolId }, teacher: { schoolId: actor.schoolId } } });
        if (!row || row.paymentStatus === "PAID") throw new ApiError(409, "Unpaid payroll entry not found.");
        return queue(tx, actor, PAYROLL_PAYMENT, row.id, row.updatedAt, { ...input, paymentRef: input.paymentRef ?? null, amount: Number(row.netSalary) }, "Payroll payment", member.role);
      });
    },
    async saveExpensePolicy(actor: FinanceActor, input: { enabled: boolean; threshold: number }) {
      z.object({ enabled: z.boolean(), threshold: z.number().finite().min(0).max(99999999.99).multipleOf(0.01) }).parse(input);
      return transaction(async tx => {
        const member = await schoolFinance(tx, actor);
        if (member.role !== "SCHOOL_ADMIN") throw new ApiError(403, "School administrator required.");
        if (await tx.governanceRequest.count({ where: { schoolId: actor.schoolId, kind: EXPENSE_POST, status: "PENDING" } })) throw new ApiError(409, "Resolve pending expense requests first.");
        const previous = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPENSE_POLICY } } });
        const policy = await tx.governancePolicy.upsert({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPENSE_POLICY } }, create: { schoolId: actor.schoolId, kind: EXPENSE_POLICY, ...input }, update: input });
        await audit(tx, actor, member.role, "EXPENSE_POLICY_UPDATED", policy.id, { previous: previous ? { enabled: previous.enabled, threshold: String(previous.threshold) } : null, updated: input });
        return policy;
      });
    },
  };
}
