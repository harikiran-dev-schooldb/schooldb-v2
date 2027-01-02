import { requireSynchronousFinancialExport } from "@/features/finance-governance/export-access";
import { expenseInputSchema } from "@/features/expenses/schema";
import { financeGovernance } from "@/features/finance-governance/service";
import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { writeAuditLog } from "@/lib/audit";
import { canAccessAdminImport } from "@/features/bulk/admin-import-access";
import { validImportRows, MAX_IMPORT_BYTES, safeCsvCell, parseImportDate } from "@/features/bulk/admin-import-core";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ kind: string }> };
type Row = Record<string, string>;
const kinds = new Set(["inventory", "expenses", "calendar", "parent-links", "salary-structures"]);
const date = parseImportDate;
const number = (value: string) => value !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const csv = (rows: Row[]) => {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [headers.join(","), ...rows.map(row=>headers.map(h=>safeCsvCell(row[h]??"")).join(","))].join("\n");
};

async function validate(kind: string, rows: Row[], schoolId: string) {
  const errors: { row: number; message: string }[] = [];
  if (!rows.length) errors.push({ row: 0, message: "At least one row is required." });
  if (rows.length > 1000) errors.push({ row: 0, message: "Maximum 1,000 rows per import." });

  let existingAssetCodes = new Set<string>();
  let parentByEmail = new Map<string, string>();
  let studentByAdmissionNo = new Map<string, string>();
  let existingParentLinks = new Set<string>();
  let teacherByEmployeeId = new Map<string, string>();
  let existingSalaryKeys = new Set<string>();

  if (rows.length > 0 && rows.length <= 1000) {
    if (kind === "inventory") {
      const codes = Array.from(
        new Set(rows.map((r) => r.assetCode?.trim()).filter((c): c is string => Boolean(c))),
      );
      if (codes.length > 0) {
        const existing = await prisma.inventoryItem.findMany({
          where: { schoolId, assetCode: { in: codes } },
          select: { assetCode: true },
        });
        existingAssetCodes = new Set(existing.map((i) => i.assetCode));
      }
    } else if (kind === "parent-links") {
      const [parents, students, links] = await Promise.all([
        prisma.user.findMany({
          where: { memberships: { some: { schoolId, role: "PARENT", isActive: true } } },
          select: { id: true, email: true },
        }),
        prisma.student.findMany({
          where: {
            schoolId,
            status: "ACTIVE",
            admissionNumberReused: false,
            archivedAdmissionNo: null,
          },
          select: { id: true, admissionNo: true },
        }),
        prisma.parentStudentLink.findMany({
          where: { schoolId },
          select: { parentUserId: true, studentId: true },
        }),
      ]);
      parentByEmail = new Map(parents.map((p) => [p.email.toLowerCase(), p.id]));
      studentByAdmissionNo = new Map(students.map((s) => [s.admissionNo.toLowerCase(), s.id]));
      existingParentLinks = new Set(links.map((l) => `${l.parentUserId}|${l.studentId}`));
    } else if (kind === "salary-structures") {
      const [teachers, salaries] = await Promise.all([
        prisma.teacher.findMany({
          where: { schoolId },
          select: { id: true, employeeId: true },
        }),
        prisma.salaryStructure.findMany({
          where: { schoolId },
          select: { teacherId: true, effectiveFrom: true },
        }),
      ]);
      teacherByEmployeeId = new Map(teachers.map((t) => [t.employeeId.toLowerCase(), t.id]));
      existingSalaryKeys = new Set(
        salaries.map((s) => `${s.teacherId}|${s.effectiveFrom.getTime()}`),
      );
    }
  }

  const seen = new Set<string>();
  for (let index = 0; index < rows.length; index++) {
    const r = rows[index]; let message = ""; let key = "";
    if (kind === "inventory") {
      key = r.assetCode?.trim().toLowerCase();
      if (!key || !r.name?.trim() || !r.category?.trim()) message = "assetCode, name and category are required.";
      else if (number(r.quantity || "0") === null || number(r.reorderLevel || "0") === null || (r.unitCost && number(r.unitCost) === null)) message = "quantity, reorderLevel and unitCost must be numbers.";
      else if ((r.purchaseDate && !date(r.purchaseDate)) || (r.warrantyUntil && !date(r.warrantyUntil))) message = "Purchase and warranty dates must use valid YYYY-MM-DD dates.";
      else if (existingAssetCodes.has(r.assetCode.trim())) message = "Asset code already exists.";
    }
    if (kind === "expenses") {
      if (!expenseInputSchema.safeParse({ ...r, vendor: r.vendor ?? "", referenceNo: r.referenceNo ?? "", remarks: r.remarks ?? "" }).success) message = "category, description, positive numeric amount, expenseDate (YYYY-MM-DD) and a valid paymentMode are required.";
    }
    if (kind === "calendar") {
      if (!r.title?.trim() || !date(r.startDate) || !date(r.endDate)) message = "title, startDate and endDate (YYYY-MM-DD) are required.";
      else if (date(r.endDate)! < date(r.startDate)!) message = "endDate cannot be before startDate.";
    }
    if (kind === "parent-links") {
      key = `${r.parentEmail?.trim().toLowerCase()}|${r.admissionNo?.trim().toLowerCase()}`;
      if (!r.parentEmail?.trim() || !r.admissionNo?.trim()) message = "parentEmail and admissionNo are required.";
      else {
        const parentId = parentByEmail.get(r.parentEmail.trim().toLowerCase());
        const studentId = studentByAdmissionNo.get(r.admissionNo.trim().toLowerCase());
        if (!parentId) message = "No active parent login exists for this email.";
        else if (!studentId) message = "Admission number was not found.";
        else if (existingParentLinks.has(`${parentId}|${studentId}`)) message = "This parent-student link already exists.";
      }
    }
    if (kind === "salary-structures") {
      key = `${r.employeeId?.trim().toLowerCase()}|${r.effectiveFrom}`;
      const effectiveDate = date(r.effectiveFrom);
      if (!r.employeeId?.trim() || !effectiveDate || number(r.basicSalary) === null || Number(r.basicSalary) <= 0) message = "employeeId, effectiveFrom (YYYY-MM-DD) and positive numeric basicSalary are required.";
      else {
        const teacherId = teacherByEmployeeId.get(r.employeeId.trim().toLowerCase());
        if (!teacherId) message = "Employee ID was not found.";
        else if (existingSalaryKeys.has(`${teacherId}|${effectiveDate.getTime()}`)) message = "A salary structure already exists for this effective date.";
        try {
          const allowances = JSON.parse(r.allowances || "{}");
          const deductions = JSON.parse(r.deductions || "{}");
          if (Array.isArray(allowances) || Array.isArray(deductions) || !allowances || !deductions || typeof allowances !== "object" || typeof deductions !== "object") throw new Error();
        } catch {
          message = "allowances and deductions must be JSON objects.";
        }
      }
    }
    if (key && seen.has(key)) message = "Duplicate row in this file."; if (key) seen.add(key);
    if (message) errors.push({ row: index + 2, message });
  }
  return errors;
}

export async function POST(request: Request, { params }: Context) {
  return apiHandler(async () => {
    const member = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]); const { kind } = await params;
    if (!kinds.has(kind)) return ApiResponse.error("Unsupported import type.", 404);
    if(!canAccessAdminImport(member,kind,true))return ApiResponse.error("Import not enabled for this school.",403);
    const raw=await request.text();
    if(new TextEncoder().encode(raw).length>MAX_IMPORT_BYTES)return ApiResponse.error("Import payload exceeds 2 MB.",413);
    let body:unknown;
    try{body=JSON.parse(raw);}catch{return ApiResponse.error("Invalid import JSON.",400);}
    if(!body||typeof body!=="object"||Array.isArray(body)||!("rows" in body)||!validImportRows(body.rows)||("dryRun" in body&&typeof body.dryRun!=="boolean"))return ApiResponse.error("Invalid import rows. Use 1–1,000 rows with bounded text cells.",400);
    const rows=body.rows;
    const dryRun="dryRun" in body&&body.dryRun===true;
    const errors = await validate(kind, rows, member.schoolId);
    if (dryRun) return ApiResponse.success({ valid: errors.length === 0, errors, total: rows.length });
    if (errors.length) return ApiResponse.error(`Import validation failed on ${errors.length} row(s). Run a dry run for details.`, 400);
    if (kind === "expenses") {
      const result = await financeGovernance.importExpenses(member, rows, request.headers.get("Idempotency-Key") ?? "");
      return ApiResponse.success(result, `${result.requested} expense requests submitted for independent approval.`, 202);
    }
    if (kind === "salary-structures" && member.role !== "SCHOOL_ADMIN") return ApiResponse.error("School administrator required for salary imports.", 403);
    const ids = await prisma.$transaction(async (tx) => {
      let created: string[] = [];
      if (kind === "inventory") {
        const inserted = await tx.inventoryItem.createManyAndReturn({
          data: rows.map((r) => ({
            schoolId: member.schoolId,
            assetCode: r.assetCode.trim(),
            name: r.name.trim(),
            category: r.category.trim(),
            location: r.location?.trim() || null,
            quantity: Number(r.quantity || 0),
            reorderLevel: Number(r.reorderLevel || 0),
            unitCost: r.unitCost ? Number(r.unitCost) : null,
            condition: r.condition?.trim() || "GOOD",
            custodian: r.custodian?.trim() || null,
            purchaseDate: r.purchaseDate ? date(r.purchaseDate) : null,
            warrantyUntil: r.warrantyUntil ? date(r.warrantyUntil) : null,
            createdBy: member.userId,
          })),
          select: { id: true },
        });
        created = inserted.map((i) => i.id);
      } else if (kind === "calendar") {
        const inserted = await tx.schoolCalendarEvent.createManyAndReturn({
          data: rows.map((r) => ({
            schoolId: member.schoolId,
            title: r.title.trim(),
            description: r.description?.trim() || null,
            category: r.category?.trim() || "EVENT",
            startDate: date(r.startDate)!,
            endDate: date(r.endDate)!,
            targetType: "SCHOOL",
            targetLabel: "Whole school",
            createdBy: member.userId,
          })),
          select: { id: true },
        });
        created = inserted.map((i) => i.id);
      } else if (kind === "parent-links") {
        const [parents, students] = await Promise.all([
          tx.user.findMany({
            where: { memberships: { some: { schoolId: member.schoolId, role: "PARENT", isActive: true } } },
            select: { id: true, email: true },
          }),
          tx.student.findMany({
            where: {
              schoolId: member.schoolId,
              status: "ACTIVE",
              admissionNumberReused: false,
              archivedAdmissionNo: null,
            },
            select: { id: true, admissionNo: true },
          }),
        ]);
        const parentMap = new Map(parents.map((p) => [p.email.toLowerCase(), p.id]));
        const studentMap = new Map(students.map((s) => [s.admissionNo.toLowerCase(), s.id]));
        const inserted = await tx.parentStudentLink.createManyAndReturn({
          data: rows.map((r) => {
            const parentUserId = parentMap.get(r.parentEmail.trim().toLowerCase());
            const studentId = studentMap.get(r.admissionNo.trim().toLowerCase());
            if (!parentUserId || !studentId) {
              throw new Error("Referenced parent or student no longer exists.");
            }
            return {
              schoolId: member.schoolId,
              parentUserId,
              studentId,
              relationship: r.relationship?.trim() || null,
            };
          }),
          select: { id: true },
        });
        created = inserted.map((i) => i.id);
      } else if (kind === "salary-structures") {
        const teachers = await tx.teacher.findMany({
          where: { schoolId: member.schoolId },
          select: { id: true, employeeId: true },
        });
        const teacherMap = new Map(teachers.map((t) => [t.employeeId.toLowerCase(), t.id]));
        const inserted = await tx.salaryStructure.createManyAndReturn({
          data: rows.map((r) => {
            const teacherId = teacherMap.get(r.employeeId.trim().toLowerCase());
            if (!teacherId) {
              throw new Error("Referenced employee no longer exists.");
            }
            return {
              schoolId: member.schoolId,
              teacherId,
              effectiveFrom: date(r.effectiveFrom)!,
              basicSalary: Number(r.basicSalary),
              allowances: JSON.parse(r.allowances || "{}"),
              deductions: JSON.parse(r.deductions || "{}"),
              createdBy: member.userId,
            };
          }),
          select: { id: true },
        });
        created = inserted.map((i) => i.id);
      }
      await writeAuditLog(tx,{ actor: member, module: "SYSTEM", action: "IMPORT", entityType: kind, summary: `Imported ${created.length} ${kind} records.`, metadata: { kind, createdIds: created, created: created.length, snapshotAt: new Date().toISOString(), rollbackAvailable: true, bulkAdmin: true } });
      return created;
    }, { timeout: 30_000, isolationLevel:"Serializable" });
    return ApiResponse.success({ created: ids.length }, `${ids.length} records imported.`);
  });
}

export async function GET(_request: Request, { params }: Context) {
  return apiHandler(async () => {
  const member = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]); const { kind } = await params;
    if (kind === "expenses" || kind === "salary-structures") await requireSynchronousFinancialExport(); if (!kinds.has(kind)) return new NextResponse("Unsupported export", { status: 404 });
  if(!canAccessAdminImport(member,kind,false))return new NextResponse("Export not enabled for this school.",{status:403});
  let rows: Row[] = [];
  if (kind === "inventory") rows = (await prisma.inventoryItem.findMany({ where: { schoolId: member.schoolId }, orderBy: { assetCode: "asc" } })).map((r) => ({ assetCode: r.assetCode, name: r.name, category: r.category, location: r.location ?? "", quantity: String(r.quantity), reorderLevel: String(r.reorderLevel), unitCost: r.unitCost?.toString() ?? "", condition: r.condition, custodian: r.custodian ?? "" }));
  if (kind === "expenses") rows = (await prisma.expense.findMany({ where: { schoolId: member.schoolId }, orderBy: { expenseDate: "desc" } })).map((r) => ({ category: r.category, description: r.description, vendor: r.vendor ?? "", amount: r.amount.toString(), expenseDate: r.expenseDate.toISOString().slice(0, 10), paymentMode: r.paymentMode, referenceNo: r.referenceNo ?? "", remarks: r.remarks ?? "" }));
  if (kind === "calendar") rows = (await prisma.schoolCalendarEvent.findMany({ where: { schoolId: member.schoolId, archived: false }, orderBy: { startDate: "asc" } })).map((r) => ({ title: r.title, description: r.description ?? "", category: r.category, startDate: r.startDate.toISOString().slice(0, 10), endDate: r.endDate.toISOString().slice(0, 10) }));
  if (kind === "parent-links") rows = (await prisma.parentStudentLink.findMany({ where: { schoolId: member.schoolId, active: true }, include: { parentUser: true, student: true } })).map((r) => ({ parentEmail: r.parentUser.email, admissionNo: r.student.admissionNo, relationship: r.relationship ?? "" }));
  if (kind === "salary-structures") rows = (await prisma.salaryStructure.findMany({ where: { schoolId: member.schoolId }, include: { teacher: true }, orderBy: { effectiveFrom: "desc" } })).map((r) => ({ employeeId: r.teacher.employeeId, effectiveFrom: r.effectiveFrom.toISOString().slice(0, 10), basicSalary: r.basicSalary.toString(), allowances: JSON.stringify(r.allowances), deductions: JSON.stringify(r.deductions) }));
  return new NextResponse(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-export.csv"`, "Cache-Control": "no-store" } });

  });
}
