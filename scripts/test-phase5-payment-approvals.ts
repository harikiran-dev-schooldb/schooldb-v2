import assert from "node:assert/strict";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { createFinanceGovernanceService } from "../src/features/finance-governance/core.ts";
import { createPaymentGovernanceService } from "../src/features/finance-governance/payment-core.ts";
import { dispatchApprovedRefund } from "../src/features/finance-governance/refund-dispatch.ts";
import { reconcileRefundInTransaction } from "../src/features/online-payments/refund-reconciliation-core.ts";
import { withTransactionRetry } from "../src/lib/transaction-retry.ts";
const url = new URL(process.env.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || !/^\/schooldb_phase4_verify_\d+_\d+$/.test(url.pathname)) throw new Error("Temporary local test database required.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
const service = { ...createFinanceGovernanceService(db), ...createPaymentGovernanceService(db) };
const admin = { schoolId: "p4_school_a", userId: "p4_user_admin_a" };
const maker = { ...admin, userId: "p4_user_teacher_a2" };
const foreignAdmin = { schoolId: "p4_school_b", userId: "p4_user_admin_b" };
let count = 0;
async function check(name: string, fn: () => Promise<void>) { await fn(); console.log(`PAYMENT APPROVAL PASS [${++count}]: ${name}`); }
try {
  await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: true } });
  await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { role: "ACCOUNTANT", isActive: true, permissionTemplateId: null, customPermissionsEnabled: false, actionPermissions: [], dataScope: { level: "SCHOOL" } } });
  const item = await db.studentFeeItem.findFirstOrThrow({ where: { studentFee: { schoolId: admin.schoolId } } });
  let serial = 0;
  async function payment(online = false) {
    const installment = await db.studentFeeInstallment.create({ data: { studentFeeItemId: item.id, name: `Payment fixture ${++serial}`, amount: 100, payableAmount: 100, paidAmount: 100, status: "PAID", dueDate: new Date(), sequence: serial + 10 } });
    const row = await db.feePayment.create({ data: {
      schoolId: admin.schoolId, studentEnrollmentId: "p4_enr_a1_a", receiptNo: `PAYMENT-APPROVAL-${serial}`, amount: 100, paymentDate: new Date(), paymentMode: online ? "ONLINE" : "CASH",
      allocations: { create: { studentFeeInstallmentId: installment.id, amount: 100 } },
    } });
    if (online) await db.cashfreePaymentOrder.create({ data: {
      schoolId: admin.schoolId, studentEnrollmentId: row.studentEnrollmentId, providerOrderId: `SYNTHETIC-ORDER-${serial}`, idempotencyKey: `synthetic-key-${serial}`,
      amount: 100, status: "PAID", requestedByUserId: maker.userId, feePaymentId: row.id,
    } });
    return { row, installment };
  }
  const manual = await payment();
  let reversalId = "";
  await check("concurrent duplicate reversal requests share one pending identity", async () => {
    const requests = await Promise.all([service.submitPayment(maker, manual.row.id, "Duplicate collection"), service.submitPayment(maker, manual.row.id, "Duplicate collection")]);
    assert.equal(requests[0].id, requests[1].id); reversalId = requests[0].id;
    assert.equal(requests[0].kind, "FINANCIAL_REVERSAL");
    assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: manual.row.id } })).status, "SUCCESS");
  });
  await check("cross-tenant, staff, platform, self-approval and permission denials", async () => {
    await assert.rejects(service.submitPayment(foreignAdmin, manual.row.id, "Foreign request"), /not found/);
    await assert.rejects(service.decide(foreignAdmin, reversalId, "APPROVED"), /not found/);
    await assert.rejects(service.decide(maker, reversalId, "APPROVED"), /independent/);
    await assert.rejects(service.decide({ ...admin, userId: "p4_user_super_a" }, reversalId, "APPROVED"), /independent/);
    for (const role of ["TEACHER", "RECEPTIONIST", "PARENT", "STUDENT"] as const) {
      await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { role, customPermissionsEnabled: true, permissions: ["FEES:MANAGE"] } });
      await assert.rejects(service.submitPayment(maker, manual.row.id, "Duplicate collection"), /access required/);
    }
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { role: "ACCOUNTANT", customPermissionsEnabled: true, permissions: [] } });
    await assert.rejects(service.decide(admin, reversalId, "APPROVED"), /access required/);
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { customPermissionsEnabled: false, dataScope: { level: "CLASS", classIds: ["p4_cls_a2"] } } });
    await assert.rejects(service.decide(admin, reversalId, "APPROVED"), /not found/);
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { dataScope: { level: "SCHOOL" }, customPermissionsEnabled: true, permissions: ["FEES:MANAGE"], actionPermissions: ["FEES:VIEW"] } });
    await assert.rejects(service.submitPayment(maker, manual.row.id, "Duplicate collection"), /access required/);
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { actionPermissions: [], customPermissionsEnabled: false } });
  });
  await check("concurrent reversal approval applies balances/activity/audit once and retains history", async () => {
    const results = await Promise.allSettled([service.decide(admin, reversalId, "APPROVED"), service.decide(admin, reversalId, "APPROVED")]);
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1, JSON.stringify(results));
    assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: manual.row.id } })).status, "VOID");
    assert.equal(Number((await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: manual.installment.id } })).paidAmount), 0);
    assert.equal(await db.feePaymentAllocation.count({ where: { paymentId: manual.row.id } }), 1);
    assert.equal(await db.studentActivity.count({ where: { sourceType: "FEE_PAYMENT_VOID", sourceId: manual.row.id } }), 1);
    assert.equal(await db.auditLog.count({ where: { entityId: reversalId, action: "APPROVED" } }), 1);
  });
  await check("school administrator cannot approve their own request", async () => {
    const fixture = await payment();
    const request = await service.submitPayment(admin, fixture.row.id, "Administrator request");
    await assert.rejects(service.decide(admin, request.id, "APPROVED"), /independent/);
  });
  await check("stale and expired requests cannot reverse a payment", async () => {
    const fixture = await payment();
    const request = await service.submitPayment(maker, fixture.row.id, "Stale payment request");
    await db.feePayment.update({ where: { id: fixture.row.id }, data: { remarks: "Changed after request" } });
    await assert.rejects(service.decide(admin, request.id, "APPROVED"), /Payment changed/);
    await db.governanceRequest.update({ where: { id: request.id }, data: { dueAt: new Date(0) } });
    await assert.rejects(service.decide(admin, request.id, "APPROVED"), /expired/);
    await service.decide(admin, request.id, "REJECTED");
    assert.equal(Number((await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: fixture.installment.id } })).paidAmount), 100);
  });
  const online = await payment(true);
  const refundRequest = await service.submitPayment(maker, online.row.id, "Refund duplicate online payment");
  await check("refund requires approval; concurrent approval persists one command without changing ledger", async () => {
    assert.equal(refundRequest.kind, "FINANCIAL_REFUND");
    await assert.rejects(service.claimRefund(maker, refundRequest.id), /approval required/);
    const results = await Promise.allSettled([service.decide(admin, refundRequest.id, "APPROVED"), service.decide(admin, refundRequest.id, "APPROVED")]);
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1, JSON.stringify(results));
    assert.equal(await db.cashfreeRefund.count({ where: { feePaymentId: online.row.id } }), 1);
    assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: online.row.id } })).status, "SUCCESS");
    assert.equal(Number((await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: online.installment.id } })).paidAmount), 100);
  });
  const refund = await db.cashfreeRefund.findUniqueOrThrow({ where: { approvalRequestId: refundRequest.id }, include: { order: true } });
  await check("tenant FK, dispatch authorization and live approver revocation", async () => {
    await assert.rejects(service.claimRefund(foreignAdmin, refundRequest.id), /approval required/);
    await assert.rejects(service.claimRefund({ ...admin, userId: "p4_user_super_a" }, refundRequest.id), /School finance/);
    await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: false } });
    await assert.rejects(service.claimRefund(maker, refundRequest.id), /access required/);
    await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: true } });
    const foreignRequest = await db.governanceRequest.create({ data: { schoolId: foreignAdmin.schoolId, kind: "FINANCIAL_REFUND", pendingKey: "foreign-fixture", entityId: "foreign", entityLabel: "Synthetic", entityRevision: new Date(), makerUserId: foreignAdmin.userId, makerName: "Synthetic", dueAt: new Date() } });
    await assert.rejects(db.cashfreeRefund.update({ where: { id: refund.id }, data: { approvalRequestId: foreignRequest.id } }), /foreign key|Foreign key|constraint/i);
  });
  await check("one live dispatch lease, timeout retry identity and lease recovery", async () => {
    let entered!: () => void;
    let finish!: () => void;
    const sending = new Promise<void>(resolve => { entered = resolve; });
    const gate = new Promise<void>(resolve => { finish = resolve; });
    const first = dispatchApprovedRefund(service, maker, refundRequest.id, async command => { entered(); await gate; return command; });
    await sending;
    try { await assert.rejects(dispatchApprovedRefund(service, admin, refundRequest.id, async () => { throw new Error("must not send"); }), /already in progress/); }
    finally { finish(); }
    await first;
    let attemptedId = "";
    await assert.rejects(dispatchApprovedRefund(service, maker, refundRequest.id, async command => { attemptedId = command.providerRefundId; throw new Error("Synthetic transport timeout"); }), /timeout/);
    assert.equal(attemptedId, refund.providerRefundId);
    assert.equal((await db.cashfreeRefund.findUniqueOrThrow({ where: { id: refund.id } })).status, "PENDING");
    await db.cashfreeRefund.update({ where: { id: refund.id }, data: { dispatchToken: "expired-test-lease", dispatchLeaseUntil: new Date(0) } });
    const claim = await service.claimRefund(maker, refundRequest.id);
    assert.equal(claim.refund.providerRefundId, attemptedId);
    if (!claim.completed) await service.releaseRefund(maker.schoolId, refund.id, claim.token);
  });
  await check("concurrent provider confirmations atomically reverse once; late responses cannot downgrade", async () => {
    const provider = { refund_id: refund.providerRefundId, refund_status: "SUCCESS", refund_amount: 100 };
    const apply = () => withTransactionRetry(() => db.$transaction(tx => reconcileRefundInTransaction(tx, refund.order, provider), { isolationLevel: "Serializable" }));
    await Promise.all([apply(), apply()]);
    assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: online.row.id } })).status, "REFUNDED");
    assert.equal(Number((await db.studentFeeInstallment.findUniqueOrThrow({ where: { id: online.installment.id } })).paidAmount), 0);
    assert.equal(await db.studentActivity.count({ where: { sourceType: "CASHFREE_REFUND", sourceId: refund.id } }), 1);
    assert.equal(await db.auditLog.count({ where: { entityId: refund.id, action: "REFUND_CONFIRMED" } }), 1);
    await db.$transaction(tx => reconcileRefundInTransaction(tx, refund.order, { ...provider, refund_status: "PENDING" }), { isolationLevel: "Serializable" });
    assert.equal((await db.cashfreeRefund.findUniqueOrThrow({ where: { id: refund.id } })).status, "SUCCESS");
    await dispatchApprovedRefund(service, maker, refundRequest.id, async () => { throw new Error("Completed refund must not send"); });
  });
  await check("ledger error rolls provider status and approval data back without clamping balances", async () => {
    const fixture = await payment(true);
    const request = await service.submitPayment(maker, fixture.row.id, "Rollback test refund");
    await service.decide(admin, request.id, "APPROVED");
    const command = await db.cashfreeRefund.findUniqueOrThrow({ where: { approvalRequestId: request.id }, include: { order: true } });
    await db.studentFeeInstallment.update({ where: { id: fixture.installment.id }, data: { paidAmount: 0 } });
    await assert.rejects(db.$transaction(tx => reconcileRefundInTransaction(tx, command.order, { refund_id: command.providerRefundId, refund_status: "SUCCESS" }), { isolationLevel: "Serializable" }), /balance requires review/);
    assert.equal((await db.cashfreeRefund.findUniqueOrThrow({ where: { id: command.id } })).status, "PENDING");
    assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: fixture.row.id } })).status, "SUCCESS");
  });
  await check("narrowed inbox scopes and malformed nested tenant records fail closed", async () => {
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { dataScope: { level: "CLASS", classIds: ["p4_cls_a2"] } } });
    assert.equal((await service.list(maker)).length, 0);
    await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { dataScope: { level: "SCHOOL" } } });
    const invalidEnrollment = await db.studentEnrollment.create({ data: { schoolId: maker.schoolId, studentId: "p4_stu_b1_a", academicYearId: "p4_ay_a", classId: "p4_cls_a1", sectionId: "p4_sec_a1_a" } });
    const invalid = await db.feePayment.create({ data: { schoolId: maker.schoolId, studentEnrollmentId: invalidEnrollment.id, receiptNo: "SYNTHETIC-NESTED-MISMATCH", amount: 1, paymentMode: "CASH", paymentDate: new Date() } });
    await assert.rejects(service.submitPayment(maker, invalid.id, "Nested relation test"), /not found/);
  });
  console.log(`ALL ${count} PAYMENT APPROVAL INTEGRATION GROUPS PASSED — no gateway transport used.`);
} finally { await db.$disconnect(); }
