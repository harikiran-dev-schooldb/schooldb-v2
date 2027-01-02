import assert from "node:assert/strict";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { createFinanceGovernanceService } from "../src/features/finance-governance/core.ts";
import { FINANCIAL_CONCESSION } from "../src/features/finance-governance/policy.ts";
const url = new URL(process.env.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || !/^\/schooldb_phase4_verify_\d+_\d+$/.test(url.pathname)) throw new Error("Temporary local test database required.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
try {
  const service = createFinanceGovernanceService(db);
  const actor = { schoolId: "p4_school_a", userId: "p4_user_admin_a" };
  const maker = "p4_user_teacher_a2";
  await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { role: "ACCOUNTANT", customPermissionsEnabled: false, permissionTemplateId: null } });
  const request = await db.governanceRequest.create({ data: {
    schoolId: actor.schoolId, kind: FINANCIAL_CONCESSION, entityId: "synthetic-installment",
    entityLabel: "Synthetic approval", entityRevision: new Date(), makerUserId: maker, makerName: "Synthetic maker",
    pendingKey: "finance-test", financialPayload: { concession: 100 }, dueAt: new Date(Date.now() + 60000),
  } });
  await assert.rejects(service.decide({ ...actor, userId: maker }, request.id, "APPROVED"), /independent/);
  await assert.rejects(service.decide({ schoolId: "p4_school_b", userId: "p4_user_admin_b" }, request.id, "REJECTED"), /not found/);
  await assert.rejects(service.decide({ ...actor, userId: "p4_user_super_a" }, request.id, "REJECTED"), /independent/);
  const results = await Promise.allSettled([service.decide(actor, request.id, "REJECTED"), service.decide(actor, request.id, "REJECTED")]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal((await db.governanceRequest.findUniqueOrThrow({ where: { id: request.id } })).status, "REJECTED");
  assert.equal(await db.auditLog.count({ where: { schoolId: actor.schoolId, entityId: request.id, action: "REJECTED" } }), 1);
  const category = await db.feeCategory.create({ data: { schoolId: actor.schoolId, name: "Synthetic fees" } });
  const plan = await db.feePlan.create({ data: { schoolId: actor.schoolId, academicYearId: "p4_ay_a", name: "Synthetic plan" } });
  const planItem = await db.feePlanItem.create({ data: { feePlanId: plan.id, feeCategoryId: category.id, frequency: "ANNUAL", amount: 1000 } });
  const fee = await db.studentFee.create({ data: { schoolId: actor.schoolId, studentEnrollmentId: "p4_enr_a1_a", feePlanId: plan.id } });
  const item = await db.studentFeeItem.create({ data: { studentFeeId: fee.id, feePlanItemId: planItem.id, feeCategoryId: category.id, amount: 1000, finalAmount: 1000 } });
  const installment = await db.studentFeeInstallment.create({ data: { studentFeeItemId: item.id, name: "Annual", amount: 1000, payableAmount: 1000, dueDate: new Date(), sequence: 1 } });
  const submitted = await service.submitConcession({ ...actor, userId: maker }, installment.id, 100);
  assert.equal(submitted.pending, true);
  if (!submitted.pending) throw new Error("Approval required");
  const duplicate = await service.submitConcession({ ...actor, userId: maker }, installment.id, 100);
  assert.equal(duplicate.pending && duplicate.request.id, submitted.request.id);
  assert.equal(Number((await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: installment.id } })).concession), 0);
  const approvals = await Promise.allSettled([service.decide(actor, submitted.request.id, "APPROVED"), service.decide(actor, submitted.request.id, "APPROVED")]);
  assert.equal(approvals.filter(r => r.status === "fulfilled").length, 1, JSON.stringify(approvals, Object.getOwnPropertyNames(new Error()).concat(["status", "reason", "message", "code"])));
  assert.equal(Number((await db.studentFeeItem.findUniqueOrThrow({ where: { id: item.id } })).finalAmount), 900);
  assert.equal(await db.studentActivity.count({ where: { schoolId: actor.schoolId, type: "FEE_CONCESSION" } }), 1);
  const stale = await service.submitConcession({ ...actor, userId: maker }, installment.id, 150);
  if (!stale.pending) throw new Error("Approval required");
  await db.studentFeeInstallment.update({ where: { id: installment.id }, data: { paidAmount: 1 } });
  await assert.rejects(service.decide(actor, stale.request.id, "APPROVED"), /Installment changed/);
  assert.equal((await db.governanceRequest.findUniqueOrThrow({ where: { id: stale.request.id } })).status, "PENDING");
  await db.governanceRequest.update({ where: { id: stale.request.id }, data: { dueAt: new Date(0) } });
  await assert.rejects(service.decide(actor, stale.request.id, "APPROVED"), /expired/);
  await service.decide(actor, stale.request.id, "REJECTED");
  const decimalCase = await db.studentFeeInstallment.create({ data: { studentFeeItemId: item.id, name: "Exact currency boundary", amount: "100.10", payableAmount: "100.10", paidAmount: "99.90", dueDate: new Date(), sequence: 2 } });
  const decimalRequest = await service.submitConcession({ ...actor, userId: maker }, decimalCase.id, 0.2);
  if (!decimalRequest.pending) throw new Error("Approval required");
  await service.decide(actor, decimalRequest.request.id, "APPROVED");
  const exact = await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: decimalCase.id } });
  assert.equal(exact.payableAmount.toFixed(2), "99.90");
  assert.equal(exact.status, "PAID");
  await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: false } });
  await assert.rejects(service.savePolicy(actor, { enabled: true, threshold: 100 }), /access required/);
  console.log("PHASE 5 PASS: tenant isolation, accountant/platform approval denial, concurrent single decision, atomic audit, live account revocation, idempotent submission, concurrent concession execution, balance totals, stale-revision rollback.");
} finally { await db.$disconnect(); }
