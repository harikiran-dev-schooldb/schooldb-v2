import { requireSynchronousFinancialExport } from "@/features/finance-governance/export-access";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { requireTenant } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { createSchoolReportWorkbook, safeReportFilename } from "@/lib/reports/excel";
import { MAX_SYNC_EXPORT_ROWS, EXPORT_QUERY_ROW_LIMIT } from "@/lib/reports/limits";
import { studentTermBalances, matchesStudentTermStatus, STUDENT_TERM_STATUSES } from "@/features/reports/student-term-balances";

export const runtime = "nodejs";
const scopeSchema = z.object({ academicYearId: z.string().min(1).max(128), termName: z.string().trim().min(1).max(120) });
const captureSchema = scopeSchema.extend({ confirm: z.literal(true) }).strict();
const rowSchema = z.object({ key: z.string(), studentId: z.string(), admissionNo: z.string(), student: z.string().nullable(), className: z.string(), sectionName: z.string(), term: z.string(), payable: z.number().nonnegative(), paid: z.number().nonnegative(), outstanding: z.number().nonnegative(), status: z.enum(["PENDING","PARTIAL","PAID","WAIVED"]) });
type Props = { params: Promise<{ schoolSlug: string }> };
async function authorized(schoolSlug: string, capture: boolean) {
  const actor = await requireTenant(schoolSlug);
  if (!canManageSchoolPrivacy(actor) || !hasModuleAccess(actor, "REPORTS", "VIEW") || !hasModuleAccess(actor, "FEES", capture ? "MANAGE" : "VIEW") || !isRouteAllowed(actor.school, "reports")) throw new ApiError(403, "Principal or Super Admin with finance and reports access required.");
  return actor;
}

export async function POST(request: NextRequest, { params }: Props) {
  return apiHandler(async () => {
    const { schoolSlug } = await params;
    const actor = await authorized(schoolSlug, true);
    const input = captureSchema.parse(await request.json());
    const result = await runSerializableTransaction(async tx => {
      const year = await tx.academicYear.findFirst({ where: { id: input.academicYearId, schoolId: actor.schoolId }, select: { id: true, name: true } });
      if (!year) throw new ApiError(404, "Academic year not found.");
      const rows = await tx.studentFeeInstallment.findMany({
        where: { name: input.termName, studentFeeItem: { studentFee: { schoolId: actor.schoolId, active: true, feePlan: { schoolId: actor.schoolId, academicYearId: year.id }, studentEnrollment: { schoolId: actor.schoolId, academicYearId: year.id, active: true, student: { schoolId: actor.schoolId, status: "ACTIVE" } } } } },
        orderBy: { id: "asc" }, take: EXPORT_QUERY_ROW_LIMIT,
        select: { name: true, payableAmount: true, paidAmount: true, studentFeeItem: { select: { studentFee: { select: { studentEnrollment: { select: { student: { select: { id: true, admissionNo: true, fullName: true } }, class: { select: { name: true } }, section: { select: { name: true } } } } } } } } },
      });
      if (!rows.length) throw new ApiError(409, "No active allocations for this term.");
      if (rows.length > MAX_SYNC_EXPORT_ROWS) throw new ApiError(413, "Too many allocations to capture in one snapshot; no partial snapshot was saved.");
      if (rows.some(row => row.paidAmount.lt(0) || row.payableAmount.lt(0) || row.paidAmount.gt(row.payableAmount))) throw new ApiError(409, "Reconcile invalid installment balances before capturing.");
      const balances = studentTermBalances(rows.map(row => {
        const e = row.studentFeeItem.studentFee.studentEnrollment;
        const payable = Number(row.payableAmount), paid = Number(row.paidAmount);
        return { studentId: e.student.id, admissionNo: e.student.admissionNo, student: e.student.fullName, className: e.class.name, sectionName: e.section.name, term: row.name, payable, paid, outstanding: Math.max(0, payable - paid) };
      }));
      const snapshot = await tx.feeTermBalanceSnapshot.create({ data: { schoolId: actor.schoolId, academicYearId: year.id, academicYearName: year.name, termName: input.termName, capturedByUserId: actor.userId, rows: balances, rowCount: balances.length }, select: { id: true, capturedAt: true, rowCount: true } });
      await writeAuditLog(tx, { actor, module: "FEES", action: "CREATE", entityType: "FEE_TERM_SNAPSHOT", entityId: snapshot.id, summary: "Captured school-wide active student term balances.", metadata: { academicYearId: year.id, termName: input.termName, rowCount: snapshot.rowCount } });
      return snapshot;
    });
    return ApiResponse.success(result, "Term snapshot captured at the current time.", 201);
  });
}

export async function GET(request: NextRequest, { params }: Props) {
  return apiHandler(async () => {
    const { schoolSlug } = await params;
    const actor = await authorized(schoolSlug, false);
    await requireSynchronousFinancialExport(schoolSlug);
    const q = request.nextUrl.searchParams;
    const snapshotId = q.get("snapshotId");
    if (!snapshotId) {
      const input = scopeSchema.parse({ academicYearId: q.get("academicYearId"), termName: q.get("termName") });
      const snapshots = await prisma.feeTermBalanceSnapshot.findMany({ where: { schoolId: actor.schoolId, ...input }, orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 100, select: { id: true, capturedAt: true, rowCount: true } });
      return ApiResponse.success(snapshots);
    }
    const snapshot = await prisma.feeTermBalanceSnapshot.findFirst({ where: { id: snapshotId, schoolId: actor.schoolId }, include: { school: { select: { name: true } } } });
    if (!snapshot) throw new ApiError(404, "Term snapshot not found.");
    const status = z.enum(STUDENT_TERM_STATUSES).parse(q.get("status") || "ALL");
    const rows = z.array(rowSchema).max(MAX_SYNC_EXPORT_ROWS).parse(snapshot.rows).filter(row => matchesStudentTermStatus(row, status));
    const capturedAt = snapshot.capturedAt.toISOString();
    const workbook = await createSchoolReportWorkbook({ auditActor: actor, schoolName: snapshot.school.name, reportName: "Historical term balances - " + snapshot.termName, periodLabel: snapshot.academicYearName + " | captured " + capturedAt + " | " + status, sheetName: "Captured Balances", rows, columns: [
      { header: "Admission No", key: "admission", width: 16, value: row => row.admissionNo },
      { header: "Student", key: "student", width: 30, value: row => row.student },
      { header: "Class", key: "class", width: 14, value: row => row.className },
      { header: "Section", key: "section", width: 12, value: row => row.sectionName },
      { header: "Term", key: "term", width: 22, value: row => row.term },
      { header: "Payable", key: "payable", width: 16, value: row => row.payable, numFmt: "₹#,##0.00" },
      { header: "Paid", key: "paid", width: 16, value: row => row.paid, numFmt: "₹#,##0.00" },
      { header: "Outstanding", key: "outstanding", width: 16, value: row => row.outstanding, numFmt: "₹#,##0.00" },
      { header: "Status", key: "status", width: 15, value: row => row.status },
    ] });
    return new NextResponse(Buffer.from(await workbook.xlsx.writeBuffer()), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="' + safeReportFilename(snapshot.school.name) + '-term-history-' + capturedAt.slice(0, 10) + '.xlsx"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  });
}
