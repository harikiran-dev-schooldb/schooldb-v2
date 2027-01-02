import { createHash } from "node:crypto";
import type { Prisma, PrismaClient, GovernanceRequest } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { withTransactionRetry } from "../../lib/transaction-retry.ts";
import { assertExportAccess } from "../reports/export-policy.ts";
import { liveActor, audit, type FinanceActor } from "./access.ts";
export const FINANCIAL_EXPORT = "FINANCIAL_EXPORT";
export const EXPORT_POLICY = "FINANCIAL_EXPORT_POLICY";
function fingerprint(filters: Prisma.JsonValue) { return createHash("sha256").update(JSON.stringify(filters)).digest("hex"); }
export async function approveExportInTransaction(tx: Prisma.TransactionClient, actor: FinanceActor, request: GovernanceRequest) {
  const job = await tx.reportExportJob.findFirst({ where: { id: request.entityId, schoolId: actor.schoolId, requestedByUserId: request.makerUserId } });
  if (!job || job.updatedAt.getTime() !== request.entityRevision.getTime()) throw new ApiError(409, "Export job changed; reject and request a new export.");
  const maker = await tx.membership.findFirst({ where: { schoolId: actor.schoolId, userId: request.makerUserId, isActive: true }, include: { school: true, permissionTemplate: true } });
  if (!maker) throw new ApiError(403, "Current export membership required.");
  assertExportAccess(maker);
  const payload = request.financialPayload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || payload.filtersFingerprint !== fingerprint(job.filters)) throw new ApiError(409, "Export filters changed.");
}
export async function ensureExportApprovalInTransaction(tx: Prisma.TransactionClient, actor: FinanceActor, jobId: string) {

        const member = await tx.membership.findFirst({ where: { ...actor, isActive: true }, include: { school: true, permissionTemplate: true } });
        if (!member) throw new ApiError(403, "Current export membership required.");
        assertExportAccess(member);
        const job = await tx.reportExportJob.findFirst({ where: { id: jobId, schoolId: actor.schoolId, requestedByUserId: actor.userId } });
        if (!job) throw new ApiError(404, "Export job not found.");
        const previous = await tx.governanceRequest.findFirst({ where: { schoolId: actor.schoolId, kind: FINANCIAL_EXPORT, entityId: job.id } });
        if (previous) {
          const payload = previous.financialPayload;
          if (!payload || typeof payload !== "object" || Array.isArray(payload) || payload.filtersFingerprint !== fingerprint(job.filters)) throw new ApiError(409, "Export filters changed; request a new export.");
          if (previous.status !== "APPROVED" || !previous.decisionUserId || previous.decisionUserId === actor.userId) return false;
          const approver = await liveActor(tx, { ...actor, userId: previous.decisionUserId });
          return approver.role === "SCHOOL_ADMIN";
        }
        const policy = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPORT_POLICY } } });
        if (!policy?.enabled) return true;
        const request = await tx.governanceRequest.create({ data: {
          schoolId: actor.schoolId, kind: FINANCIAL_EXPORT, entityId: job.id, entityLabel: "Sensitive financial export",
          entityRevision: job.updatedAt, makerUserId: actor.userId, makerName: "School report staff",
          pendingKey: `${FINANCIAL_EXPORT}:${job.id}`, dueAt: new Date(Date.now() + 86400000), financialPayload: { filtersFingerprint: fingerprint(job.filters) },
        } });
        await audit(tx, actor, member.role, "FINANCIAL_EXPORT_REQUESTED", request.id);
        return false;

}

export function createExportGovernanceService(db: Pick<PrismaClient, "$transaction">) {
  const transaction = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => withTransactionRetry(() => db.$transaction(fn, { isolationLevel: "Serializable" }));
  return {
    async ensureExportApproval(actor: FinanceActor, jobId: string) {
      const execute = () => transaction(tx => ensureExportApprovalInTransaction(tx, actor, jobId));
      try { return await execute(); } catch (error) { if (typeof error === "object" && error && "code" in error && error.code === "P2002") return execute(); throw error; }
    },
    async saveExportPolicy(actor: FinanceActor, enabled: boolean) {
      return transaction(async tx => {
        const member = await liveActor(tx, actor);
        if (member.role !== "SCHOOL_ADMIN") throw new ApiError(403, "School administrator required.");
        if (await tx.governanceRequest.count({ where: { schoolId: actor.schoolId, kind: FINANCIAL_EXPORT, status: "PENDING" } })) throw new ApiError(409, "Resolve pending export requests first.");
        const previous = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPORT_POLICY } } });
        const policy = await tx.governancePolicy.upsert({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPORT_POLICY } }, create: { schoolId: actor.schoolId, kind: EXPORT_POLICY, enabled }, update: { enabled } });
        await audit(tx, actor, member.role, "FINANCIAL_EXPORT_POLICY_UPDATED", policy.id, { previous: previous?.enabled ?? false, updated: enabled });
        return policy;
      });
    },
  };
}
