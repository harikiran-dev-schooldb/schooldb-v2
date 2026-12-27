import { Prisma } from "@/generated/prisma/client";
import { indiaDateRange } from "@/features/fees/services/fee-date-range";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

const PAGE_SIZE = 25;
const VALID_FILTERS = new Set(["ALL", "OVERDUE", "PARTIAL"]);
const VALID_VIEWS = new Set(["STUDENT", "INSTALLMENT"]);

type SummaryRow = {
  totalOutstanding: number;
  overdueOutstanding: number;
  installmentCount: number;
  overdueCount: number;
  studentCount: number;
};
type StudentRow = {
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  sectionName: string;
  totalOutstanding: number;
  overdueAmount: number;
  installmentCount: number;
  overdueCount: number;
  earliestDueDate: string;
  maxOverdueDays: number;
  hasPartial: boolean;
};
type InstallmentRow = {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  sectionName: string;
  installmentName: string;
  categoryName: string;
  dueDate: string;
  payableAmount: number;
  paidAmount: number;
  outstanding: number;
  status: string;
  overdueDays: number;
};
type PreviewRow = {
  studentId: string;
  id: string;
  name: string;
  categoryName: string;
  dueDate: string;
  outstanding: number;
  status: string;
  overdueDays: number;
};

export async function GET(request: Request) {
  return apiHandler(async () => {
    const membership = await requireRole([
      "SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "RECEPTIONIST",
    ]);
    if (!hasModuleAccess(membership, "FEES", "VIEW")) {
      return ApiResponse.error("You do not have permission to view outstanding fees.", 403);
    }

    const schoolId = membership.schoolId;
    const { searchParams } = new URL(request.url);
    const requestedYearId = searchParams.get("academicYearId")?.trim() || null;
    const rawFilter = (searchParams.get("filter") ?? "ALL").toUpperCase();
    const filter = VALID_FILTERS.has(rawFilter) ? rawFilter : "ALL";
    const rawView = (searchParams.get("view") ?? "STUDENT").toUpperCase();
    const view = VALID_VIEWS.has(rawView) ? rawView : "STUDENT";
    const classId = (searchParams.get("classId") ?? "").trim();
    const installmentName = (searchParams.get("installmentName") ?? "").trim().slice(0, 120);
    const query = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const page = Math.max(1, Math.min(1000, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1));
    const skip = (page - 1) * PAGE_SIZE;

    const [academicYears, classes] = await Promise.all([
      prisma.academicYear.findMany({
        where: { schoolId },
        orderBy: [{ active: "desc" }, { startDate: "desc" }],
        select: { id: true, name: true, active: true },
      }),
      prisma.class.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
    ]);
    const selectedYear =
      (requestedYearId ? academicYears.find((year) => year.id === requestedYearId) : null) ??
      academicYears.find((year) => year.active) ?? academicYears[0] ?? null;
    const today = indiaDateRange().dateUtc.toISOString().slice(0, 10);

    // Keep the filtered rows in PostgreSQL. Only aggregates and the requested page cross the wire.
    const base = Prisma.sql`
      WITH base AS (
        SELECT i."id", i."name" AS "installmentName", i."dueDate",
          i."payableAmount", i."paidAmount", i."status"::text AS "status",
          (i."payableAmount" - i."paidAmount") AS "outstanding",
          GREATEST(0, (${today}::date - i."dueDate")) AS "overdueDays",
          student."id" AS "studentId",
          COALESCE(NULLIF(student."fullName", ''), student."admissionNo") AS "studentName",
          student."admissionNo", cl."name" AS "className",
          section."name" AS "sectionName", category."name" AS "categoryName"
        FROM "StudentFeeInstallment" i
        JOIN "StudentFeeItem" item ON item."id" = i."studentFeeItemId"
        JOIN "StudentFee" fee ON fee."id" = item."studentFeeId"
        JOIN "FeePlan" plan ON plan."id" = fee."feePlanId"
        JOIN "StudentEnrollment" enrollment ON enrollment."id" = fee."studentEnrollmentId"
        JOIN "Student" student ON student."id" = enrollment."studentId"
        JOIN "Class" cl ON cl."id" = enrollment."classId"
        JOIN "Section" section ON section."id" = enrollment."sectionId"
        JOIN "FeeCategory" category ON category."id" = item."feeCategoryId"
        WHERE fee."schoolId" = ${schoolId} AND fee."active" = true
          AND student."status"::text IN ('ACTIVE', 'ALUMNI')
          AND i."status"::text IN ('PENDING', 'PARTIAL')
          AND i."payableAmount" > i."paidAmount"
          ${selectedYear ? Prisma.sql`AND plan."academicYearId" = ${selectedYear.id}` : Prisma.empty}
          ${classId ? Prisma.sql`AND enrollment."classId" = ${classId}` : Prisma.empty}
          ${installmentName ? Prisma.sql`AND btrim(i."name") = ${installmentName}` : Prisma.empty}
          ${filter === "PARTIAL" ? Prisma.sql`AND i."status"::text = 'PARTIAL'` : Prisma.empty}
          ${filter === "OVERDUE" ? Prisma.sql`AND i."dueDate" < ${today}::date` : Prisma.empty}
          ${query ? Prisma.sql`AND (position(lower(${query}) in lower(i."name")) > 0
            OR position(lower(${query}) in lower(COALESCE(student."fullName", ''))) > 0
            OR position(lower(${query}) in lower(student."admissionNo")) > 0)` : Prisma.empty}
      )`;

    const [summary] = await prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
      ${base}
      SELECT COALESCE(SUM("outstanding"), 0)::float8 AS "totalOutstanding",
        COALESCE(SUM("outstanding") FILTER (WHERE "overdueDays" > 0), 0)::float8 AS "overdueOutstanding",
        COUNT(*)::int AS "installmentCount",
        COUNT(*) FILTER (WHERE "overdueDays" > 0)::int AS "overdueCount",
        COUNT(DISTINCT "studentId")::int AS "studentCount"
      FROM base`);

    let students: Array<StudentRow & { installments: PreviewRow[] }> = [];
    let installments: InstallmentRow[] = [];
    if (view === "STUDENT") {
      const studentRows = await prisma.$queryRaw<StudentRow[]>(Prisma.sql`
        ${base}
        SELECT "studentId",
          (ARRAY_AGG("studentName" ORDER BY "dueDate", "id"))[1] AS "studentName",
          (ARRAY_AGG("admissionNo" ORDER BY "dueDate", "id"))[1] AS "admissionNo",
          (ARRAY_AGG("className" ORDER BY "dueDate", "id"))[1] AS "className",
          (ARRAY_AGG("sectionName" ORDER BY "dueDate", "id"))[1] AS "sectionName",
          SUM("outstanding")::float8 AS "totalOutstanding",
          COALESCE(SUM("outstanding") FILTER (WHERE "overdueDays" > 0), 0)::float8 AS "overdueAmount",
          COUNT(*)::int AS "installmentCount",
          COUNT(*) FILTER (WHERE "overdueDays" > 0)::int AS "overdueCount",
          to_char(MIN("dueDate"), 'YYYY-MM-DD') AS "earliestDueDate",
          MAX("overdueDays")::int AS "maxOverdueDays",
          BOOL_OR("status" = 'PARTIAL') AS "hasPartial"
        FROM base
        GROUP BY "studentId"
        ORDER BY "overdueAmount" DESC, "totalOutstanding" DESC, "studentName" ASC
        LIMIT ${PAGE_SIZE} OFFSET ${skip}`);
      const previews = studentRows.length === 0 ? [] : await prisma.$queryRaw<PreviewRow[]>(Prisma.sql`
        ${base}, ranked AS (
          SELECT "studentId", "id", "installmentName" AS "name", "categoryName",
            to_char("dueDate", 'YYYY-MM-DD') AS "dueDate", "outstanding"::float8 AS "outstanding",
            "status", "overdueDays",
            ROW_NUMBER() OVER (PARTITION BY "studentId" ORDER BY "dueDate", "id") AS rank
          FROM base WHERE "studentId" IN (${Prisma.join(studentRows.map((row) => row.studentId))})
        )
        SELECT "studentId", "id", "name", "categoryName", "dueDate", "outstanding", "status", "overdueDays"
        FROM ranked WHERE rank <= 3 ORDER BY "studentId", rank`);
      const previewsByStudent = new Map<string, PreviewRow[]>();
      for (const preview of previews) {
        const items = previewsByStudent.get(preview.studentId) ?? [];
        items.push(preview);
        previewsByStudent.set(preview.studentId, items);
      }
      students = studentRows.map((row) => ({
        ...row,
        installments: previewsByStudent.get(row.studentId) ?? [],
      }));
    } else {
      installments = await prisma.$queryRaw<InstallmentRow[]>(Prisma.sql`
        ${base}
        SELECT "id", "studentId", "studentName", "admissionNo", "className", "sectionName",
          "installmentName", "categoryName", to_char("dueDate", 'YYYY-MM-DD') AS "dueDate",
          "payableAmount"::float8 AS "payableAmount", "paidAmount"::float8 AS "paidAmount",
          "outstanding"::float8 AS "outstanding", "status", "overdueDays"
        FROM base ORDER BY "dueDate" ASC, "id" ASC
        LIMIT ${PAGE_SIZE} OFFSET ${skip}`);
    }

    return ApiResponse.success({
      academicYearId: selectedYear?.id ?? null,
      academicYearName: selectedYear?.name ?? null,
      academicYears, classes, filter, view, page, pageSize: PAGE_SIZE,
      total: view === "STUDENT" ? summary.studentCount : summary.installmentCount,
      summary,
      students,
      installments,
    });
  });
}
