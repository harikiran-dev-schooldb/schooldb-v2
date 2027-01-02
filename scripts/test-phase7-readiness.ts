import * as auditSanitization from "../src/lib/audit-sanitization.ts";
import { ensureExportApprovalInTransaction, createExportGovernanceService } from "../src/features/finance-governance/export-core.ts";
import { assertExportAccess } from "../src/features/reports/export-policy.ts";
import { withTransactionRetry } from "../src/lib/transaction-retry.ts";
import { isSelfServiceRole, isStudentIdAccessible } from "../src/lib/access-control.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import { Pool } from "pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { ApiError } from "../src/lib/errors.ts";
import * as databaseErrors from "../src/lib/database-error.ts";
import { ContactEncryptionError } from "../src/features/privacy/server-contact-crypto.ts";
import * as auditContext from "../src/lib/audit-context.ts";
import { createFinanceGovernanceService } from "../src/features/finance-governance/core.ts";
import { createPaymentGovernanceService } from "../src/features/finance-governance/payment-core.ts";
import { createExpensePayrollService } from "../src/features/finance-governance/expense-payroll-core.ts";
import { evaluateAuthorization } from "../src/lib/authorization/engine.ts";
const url = new URL(process.env.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || !/^\/schooldb_phase4_verify_\d+_\d+$/.test(url.pathname)) throw new Error("Temporary local test database required.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
const pool = new Pool({ connectionString: url.toString() });
const service = { ...createFinanceGovernanceService(db), ...createPaymentGovernanceService(db), ...createExpensePayrollService(db), ...createExportGovernanceService(db) };
const require = createRequire(import.meta.url);
// Test-only dependency injection. Production auth is unchanged; no bypass flags are built into the application.
function loadRoute(path: string, dependencies: Record<string, unknown>): Record<string, (...args: unknown[]) => Promise<Response>> {
  const source = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, require: (name: string) => { if (name in dependencies) return dependencies[name]; if (name === "zod" || name === "next/server") return require(name); throw new Error(`Unexpected route dependency ${name}`); }, Error, TypeError, Date, Request, Response, URL, Buffer, console }, { filename: path });
  return exports;
}
try {
  const response = loadRoute("src/lib/response.ts", {});
  const audit = loadRoute("src/lib/audit.ts", { "./errors": { ApiError }, "./audit-sanitization": auditSanitization, "./audit-context": auditContext, "@/lib/prisma": { prisma: db } });
  const api = loadRoute("src/lib/api.ts", { "./audit": audit, "./audit-context": auditContext, "./errors": { ApiError }, "./response": response, "./database-error": databaseErrors, "@/features/privacy/server-contact-crypto": { ContactEncryptionError } });
  let identity: { schoolId: string; userId: string } | null = null;
  const authenticate = async (roles: string[]) => {
    if (!identity) throw new ApiError(401, "Authentication required.");
    const member = await db.membership.findFirst({ where: { ...identity, isActive: true }, include: { user: true, school: true, permissionTemplate: true } });
    if (member) auditContext.setAuditActor(member);
    if (!member || !roles.includes(member.role)) throw new ApiError(403, "Authorized base role required.");
    return member;
  };
  const dependencies = { "@/lib/api": api, "@/lib/response": response, "@/lib/auth": { requireRoleStrict: authenticate, requireRole: authenticate }, "@/features/finance-governance/service": { financeGovernance: service }, "@/features/reports/report-export.service": { processReportExportJob: async () => { throw new Error("Financial route fixture must not start a worker"); } } };
  const submit = loadRoute("src/app/api/v1/fee-payments/[id]/void/route.ts", dependencies).POST;
  const decide = loadRoute("src/app/api/v1/finance-governance/[id]/route.ts", dependencies).POST;
  const synchronousGuard = loadRoute("src/features/finance-governance/export-access.ts", { "@/lib/auth": { requireRoleStrict: authenticate, requireGranularAction: async () => authenticate(["SCHOOL_ADMIN", "SUPER_ADMIN"]) }, "@/lib/prisma": { prisma: db }, "@/lib/errors": { ApiError }, "./export-core": { EXPORT_POLICY: "FINANCIAL_EXPORT_POLICY" } });
  identity = { schoolId: "p4_school_a", userId: "p4_user_admin_a" };
  await assert.rejects(synchronousGuard.requireSynchronousFinancialExport(), /queued Reports export workflow/);
  identity = null;
  const installment = await db.studentFeeInstallment.findFirstOrThrow({ where: { studentFeeItem: { studentFee: { schoolId: "p4_school_a" } } } });
  const payment = await db.feePayment.create({ data: { schoolId: "p4_school_a", studentEnrollmentId: "p4_enr_a1_a", receiptNo: "PHASE7-HTTP", paymentDate: new Date(), amount: 1, paymentMode: "CASH", allocations: { create: { studentFeeInstallmentId: installment.id, amount: 1 } } } });
  const context = { params: Promise.resolve({ id: payment.id }) };
  const request = () => new Request("http://localhost/api/v1/fee-payments/test/void", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: "Handler security fixture", schoolId: "p4_school_b", role: "SCHOOL_ADMIN", amount: 0 }) });
  assert.equal((await submit(request(), context)).status, 401);
  identity = { schoolId: "p4_school_a", userId: "p4_user_teacher_a2" };
  const queued = await submit(request(), context);
  assert.equal(queued.status, 202);
  assert.equal(queued.headers.get("Cache-Control"), "private, no-store");
  const body = await queued.json();
  assert.equal(body.success, true); assert.equal(body.data.approvalRequired, true);
  const saved = await db.governanceRequest.findUniqueOrThrow({ where: { id: body.data.requestId } });
  assert.equal(saved.schoolId, "p4_school_a");
  assert.equal(saved.makerUserId, identity.userId);
  const decisionRequest = () => new Request("http://localhost/decision", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision: "APPROVED", role: "SCHOOL_ADMIN" }) });
  assert.equal((await decide(decisionRequest(), { params: Promise.resolve({ id: saved.id }) })).status, 403);
  identity = { schoolId: "p4_school_b", userId: "p4_user_admin_b" };
  assert.equal((await decide(decisionRequest(), { params: Promise.resolve({ id: saved.id }) })).status, 404);
  await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { customPermissionsEnabled: true, permissions: [] } });
  identity = { schoolId: "p4_school_a", userId: "p4_user_teacher_a2" };
  assert.equal((await submit(request(), context)).status, 403);
  await db.membership.update({ where: { id: "p4_mem_teacher_a2" }, data: { customPermissionsEnabled: false } });
  assert.equal((await db.feePayment.findUniqueOrThrow({ where: { id: payment.id } })).status, "SUCCESS");
  assert.ok(await db.auditLog.count({ where: { schoolId: "p4_school_a", action: "AUTHORIZATION_DENIED", outcome: "DENIED" } }) > 0);
  console.log("PHASE 7 HANDLER PASS: real request handlers/validators/envelopes + isolated services reject unauthenticated, forged role, forged tenant and revoked permission requests. Identity provider is injected, not Clerk E2E.");
  const parent = await db.user.create({ data: { clerkUserId: "phase7-parent", email: "phase7-parent@fixture.invalid" } });
  await db.membership.create({ data: { schoolId: "p4_school_a", userId: parent.id, role: "PARENT" } });
  await db.studentEnrollment.create({ data: { schoolId: "p4_school_a", studentId: "p4_stu_a1_a", academicYearId: "p4_ay_b", classId: "p4_cls_a1", sectionId: "p4_sec_a1_a" } });
  const ownLink = await db.parentStudentLink.create({ data: { schoolId: "p4_school_a", parentUserId: parent.id, studentId: "p4_stu_a1_a" } });
  // A legacy malformed nested link must not leak the other school's student.
  await db.parentStudentLink.create({ data: { schoolId: "p4_school_a", parentUserId: parent.id, studentId: "p4_stu_b1_a" } });
  const selfService = loadRoute("src/lib/student-access.ts", {
    react: require("react"), "./errors": { ApiError }, "./prisma": { prisma: db }, "./access-control": { isSelfServiceRole, isStudentIdAccessible },
    "./auth": { requireMembership: async () => {
      if (!identity) throw new ApiError(401, "Authentication required.");
      const member = await db.membership.findFirst({ where: { ...identity, isActive: true }, include: { user: true, school: true } });
      if (!member) throw new ApiError(403, "Active membership required.");
      return member;
    } },
  });
  identity = { schoolId: "p4_school_a", userId: parent.id };
  const ownStudent = await selfService.requireStudentAccess(undefined, "p4_stu_a1_a") as unknown as { enrollment: { academicYearId: string } };
  assert.equal(ownStudent.enrollment.academicYearId, "p4_ay_a");
  await assert.rejects(selfService.requireStudentAccess(undefined, "p4_stu_a1_b"), /do not have access/);
  await assert.rejects(selfService.requireStudentAccess(undefined, "p4_stu_b1_a"), /do not have access/);
  await db.parentStudentLink.update({ where: { id: ownLink.id }, data: { active: false } });
  await assert.rejects(selfService.requireStudentAccess(undefined, "p4_stu_a1_a"), /No active students/);
  const student = await db.user.create({ data: { clerkUserId: "phase7-student", email: "phase7-student@fixture.invalid" } });
  await db.membership.create({ data: { schoolId: "p4_school_a", userId: student.id, role: "STUDENT" } });
  await db.student.update({ where: { id: "p4_stu_a1_b" }, data: { clerkId: "phase7-student" } });
  identity = { schoolId: "p4_school_a", userId: student.id };
  await selfService.requireStudentAccess(undefined, "p4_stu_a1_b");
  await assert.rejects(selfService.requireStudentAccess(undefined, "p4_stu_a1_a"), /do not have access/);
  await assert.rejects(selfService.requireStudentAccess(undefined, "p4_stu_b1_a"), /do not have access/);
  console.log("PHASE 7 SELF-SERVICE PASS: actual parent/student server queries enforce linked-child/self-only access, reject sibling and cross-school IDs including malformed nested links, and immediately honor link revocation.");
  identity = { schoolId: "p4_school_a", userId: "p4_user_admin_a" };
  let reportReads = 0, storageWrites = 0, storageDeletes = 0;
  let revokeAfterStorage = false;
  const reportFixture = {
    scope: { academicYearName: "Synthetic", syllabusName: "All", branchName: "All", className: "All", sectionName: "All", from: "2027-01-01", to: "2027-01-02" },
    settings: { attendanceTarget: 75, lowAttendanceThreshold: 60 }, students: { total: 0, classes: [] },
    attendance: { percentage: 0, countingRule: "Fixture", lowCount: 0, previousPercentage: 0, percentagePointChange: 0, sessions: 0, present: 0, absent: 0, halfDay: 0, total: 0, low: [] },
    fees: { collected: 0, previousCollected: 0, collectionEfficiency: 0, outstanding: 0, ageing: Object.fromEntries(["days1To30", "days31To60", "days61To90", "over90"].map(key => [key, { count: 0, amount: 0 }])) },
    finance: { expenses: 0, netCashFlow: 0 }, academics: { averagePercentage: 0, passPercentage: 0, homework: 0, subjects: [] }, operations: { overdueLoans: 0, transportAssignments: 0 }, dataQuality: { totalIssues: 0 },
    admissions: { submitted: 0, underReview: 0, approved: 0, waitlisted: 0, converted: 0, rejected: 0 },
  };
  const worker = loadRoute("src/features/reports/report-export.service.ts", {
    "@/features/finance-governance/export-core": { ensureExportApprovalInTransaction }, "@/lib/transaction-retry": { withTransactionRetry },
    "@/features/finance-governance/service": { financeGovernance: service }, "@/lib/errors": { ApiError }, "./export-policy": { assertExportAccess }, "@/lib/prisma": { prisma: db },
    "@/features/reports/report.service": { getSchoolReport: async () => { reportReads++; return reportFixture; } },
    "@/lib/private-storage": {
      savePrivateReportExport: async () => { storageWrites++; if (revokeAfterStorage) await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: false } }); return "synthetic-private-storage"; },
      deletePrivateReportExport: async () => { storageDeletes++; },
    },
  });
  const exportJob = await worker.queueSchoolReportExport({ schoolId: identity.schoolId, requestedByUserId: identity.userId, filters: { from: "2027-01-01" } }) as unknown as { id: string; approvalRequired: boolean };
  assert.equal(exportJob.approvalRequired, true);
  await worker.processReportExportJob(exportJob.id);
  assert.equal(reportReads, 0); assert.equal(storageWrites, 0);
  const approval = await db.governanceRequest.findFirstOrThrow({ where: { entityId: exportJob.id, kind: "FINANCIAL_EXPORT" } });
  const checker = await db.user.findUniqueOrThrow({ where: { clerkUserId: "phase5-export-checker" } });
  await service.decide({ schoolId: identity.schoolId, userId: checker.id }, approval.id, "APPROVED");
  revokeAfterStorage = true;
  await worker.processReportExportJob(exportJob.id);
  assert.equal((await db.reportExportJob.findUniqueOrThrow({ where: { id: exportJob.id } })).status, "FAILED");
  assert.equal(storageDeletes, 1);
  await db.membership.update({ where: { id: "p4_mem_admin_a" }, data: { isActive: true } });
  revokeAfterStorage = false;
  const writesBefore = storageWrites;
  await Promise.all([worker.processReportExportJob(exportJob.id), worker.processReportExportJob(exportJob.id)]);
  assert.equal((await db.reportExportJob.findUniqueOrThrow({ where: { id: exportJob.id } })).status, "READY");
  assert.equal(storageWrites - writesBefore, 1);
  console.log("PHASE 7 EXPORT WORKER PASS: actual queue/worker source respects approval, removes an unpublished asset after permission revocation, and publishes once under concurrent workers. Only report aggregation/private storage are test adapters.");
  await assert.rejects(db.$transaction(async tx => {
    const school = await tx.school.create({ data: { name: "Rollback-only fixture", slug: "phase7-rollback-fixture" } });
    await tx.membership.create({ data: { schoolId: school.id, userId: "nonexistent-user-fixture", role: "SCHOOL_ADMIN" } });
  }));
  assert.equal(await db.school.count({ where: { slug: "phase7-rollback-fixture" } }), 0);
  const operations = loadRoute("src/features/operations/service.ts", {
    "@/generated/prisma/client": { Prisma }, "@/features/finance-governance/service": { financeGovernance: service }, "@/lib/prisma-transaction": { runSerializableTransaction: (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => withTransactionRetry(() => db.$transaction(fn, { isolationLevel: "Serializable" })) },
    "@/lib/errors": { ApiError }, "@/lib/prisma": { prisma: db }, "@/features/notifications/events": {}, "@/features/whatsapp/service": {}, "./repository": {},
  });
  const precisionTeacher = await db.teacher.create({ data: { schoolId: "p4_school_a", employeeId: "PHASE7-DECIMAL", fullName: "Synthetic salary precision", gender: "MALE" } });
  for (const [date, amount] of [["2026-01-01", "100.10"], ["2026-12-01", "200.10"]]) await db.salaryStructure.create({ data: { schoolId: "p4_school_a", teacherId: precisionTeacher.id, effectiveFrom: new Date(date), basicSalary: amount, allowances: { housing: 0.2, transport: 0.3 }, deductions: { tax: 0.1 }, createdBy: "p4_user_admin_a" } });
  await operations.runPayroll("p4_school_a", "p4_user_admin_a", { year: 2027, month: 3 });
  const precisionEntry = await db.payrollEntry.findFirstOrThrow({ where: { teacherId: precisionTeacher.id } });
  assert.equal(precisionEntry.netSalary.toFixed(2), "200.50");
  assert.equal(await db.payrollEntry.count({ where: { teacherId: precisionTeacher.id } }), 1);
  const salaryPayment = await service.submitPayrollPayment({ schoolId: "p4_school_a", userId: "p4_user_teacher_a2" }, { entryId: precisionEntry.id, paymentMode: "BANK_TRANSFER" });
  await service.decide({ schoolId: "p4_school_a", userId: "p4_user_admin_a" }, salaryPayment.requestId, "APPROVED");
  await assert.rejects(operations.runPayroll("p4_school_a", "p4_user_admin_a", { year: 2027, month: 3 }), /Paid payroll runs/);
  console.log("PHASE 7 PAYROLL PREPARATION PASS: actual service chooses the latest eligible active salary version, calculates exact decimal totals, and refuses to rewrite a paid run.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('ALTER TABLE "AuditLog" ADD COLUMN "phase7RollbackProbe" INTEGER');
    await client.query("ROLLBACK");
    assert.equal((await client.query(`SELECT 1 FROM information_schema.columns WHERE table_name='AuditLog' AND column_name='phase7RollbackProbe'`)).rowCount, 0);
    // A previous application projection must still work with the additive schema.
    await client.query(`SELECT id,"schoolId","actorRole",action,summary FROM "AuditLog" LIMIT 1`);
  } finally { client.release(); }
  await pool.query(`INSERT INTO "AuditLog" (id,"schoolId","actorName","actorRole",module,action,"entityType",summary,"correlationId") SELECT 'phase7-perf-'||n,'p4_school_a','Synthetic','SYSTEM','SYSTEM','PERF','TEST','Synthetic audit', 'phase7:'||n FROM generate_series(1,10000) AS s(n)`);
  await pool.query('ANALYZE "AuditLog"');
  const plan = await pool.query(`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM "AuditLog" WHERE "schoolId"='p4_school_a' AND "correlationId"='phase7:5000' ORDER BY "createdAt" DESC LIMIT 25`);
  const planText = JSON.stringify(plan.rows[0]);
  assert.ok(planText.includes("AuditLog_schoolId_correlationId_idx"));
  const actor = { schoolId: "p4_school_a", userId: "synthetic", membershipId: "synthetic", role: "TEACHER", isMembershipActive: true, customPermissionsEnabled: true, permissions: ["STUDENTS:VIEW"], school: { routeAccessRestricted: false, moduleAccessRestricted: false, allowedRoutes: [] } };
  const queryDb = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }), log: [{ emit: "event", level: "query" }] });
  let queries = 0;
  queryDb.$on("query", () => { queries++; });
  try {
    const bulk = createExpensePayrollService(queryDb);
    const row = { category: "UTILITIES", description: "Synthetic query-count fixture", amount: "1", expenseDate: "2027-01-01", paymentMode: "CASH", vendor: "", referenceNo: "", remarks: "" };
    const maker = { schoolId: "p4_school_a", userId: "p4_user_teacher_a2" };
    queries = 0; await bulk.importExpenses(maker, [row], randomUUID()); const smallCount = queries;
    queries = 0; await bulk.importExpenses(maker, Array.from({ length: 100 }, () => row), randomUUID()); const largeCount = queries;
    assert.ok(largeCount <= smallCount + 2, `Bulk query growth: ${smallCount} to ${largeCount}`);
    console.log(`PHASE 7 QUERY COUNT: one-row expense import ${smallCount} SQL statements; 100-row import ${largeCount}; no per-row application query growth.`);
  } finally { await queryDb.$disconnect(); }
  const start = performance.now();
  for (let n = 0; n < 10000; n++) evaluateAuthorization({ actor, modulePolicy: { modules: ["STUDENTS"], required: "VIEW", delegable: true } });
  const elapsed = performance.now() - start;
  console.log(`PHASE 7 PERFORMANCE: 10000 authorization evaluations ${elapsed.toFixed(1)}ms; audit correlation index used on 10000 synthetic rows; execution ${plan.rows[0]["QUERY PLAN"][0]["Execution Time"]}ms. Local fixture measurements, not a load-test guarantee.`);
  console.log("PHASE 7 ROLLBACK PASS: transactional DDL rollback and prior application audit projection preserved; production rollback remains additive application rollback, not data deletion.");
} finally { await pool.end(); await db.$disconnect(); }
