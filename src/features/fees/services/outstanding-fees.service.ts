import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { ColumnSort } from "@/lib/column-sort";
import { indiaDateRange } from "./fee-date-range";
import { outstandingFeesRepository } from "../repositories/outstanding-fees.repository";

export type OutstandingStatusFilter = "ALL" | "OVERDUE" | "PARTIAL" | "PENDING";

type TermSummaryRow = {
  student_count: number;
  term_count: number;
  overdue_term_count: number;
  overdue_student_count: number;
  overdue_amount: number;
  partial_term_count: number;
  pending_term_count: number;
  installment_count: number;
  total_payable: number;
  total_concession: number;
  total_paid: number;
  total_outstanding: number;
};

type TermGroupRow = {
  student_enrollment_id: string;
  term_name: string;
  due_date: string;
  overdue_days: number;
  status: "PENDING" | "PARTIAL";
  amount: number;
  concession: number;
  payable_amount: number;
  paid_amount: number;
  outstanding: number;
  item_count: number;
  category_count: number;
  fee_plan_names: string[];
  academic_year_name: string;
  student_id: string;
  admission_no: string;
  full_name: string | null;
  class_id: string;
  class_name: string;
  class_order: number;
  section_id: string;
  section_name: string;
  roll_no: number | null;
};

function termOrderSql(sort?: ColumnSort): Prisma.Sql {
  if (!sort) {
    return Prisma.sql`ORDER BY "due_date" ASC, "overdue_days" DESC, "outstanding" DESC, "student_enrollment_id" ASC, "term_name" ASC`;
  }
  const dir = sort.direction === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  switch (sort.column) {
    case "student":
      return Prisma.sql`ORDER BY LOWER(COALESCE(NULLIF("full_name", ''), "admission_no")) ${dir}, "term_name" ASC, "student_enrollment_id" ASC`;
    case "class":
      return Prisma.sql`ORDER BY "class_order" ${dir}, "class_name" ${dir}, "section_name" ${dir}, LOWER(COALESCE(NULLIF("full_name", ''), "admission_no")) ASC, "term_name" ASC`;
    case "termName":
      return Prisma.sql`ORDER BY "term_name" ${dir}, "due_date" ASC, "student_enrollment_id" ASC`;
    case "dueDate":
      return Prisma.sql`ORDER BY "due_date" ${dir}, "outstanding" DESC, "student_enrollment_id" ASC, "term_name" ASC`;
    case "payableAmount":
      return Prisma.sql`ORDER BY "payable_amount" ${dir}, "student_enrollment_id" ASC, "term_name" ASC`;
    case "paidAmount":
      return Prisma.sql`ORDER BY "paid_amount" ${dir}, "student_enrollment_id" ASC, "term_name" ASC`;
    case "outstanding":
      return Prisma.sql`ORDER BY "outstanding" ${dir}, "due_date" ASC, "student_enrollment_id" ASC, "term_name" ASC`;
    case "status":
      return Prisma.sql`ORDER BY "status" ${dir}, "due_date" ASC, "student_enrollment_id" ASC, "term_name" ASC`;
    default:
      return Prisma.sql`ORDER BY "due_date" ASC, "outstanding" DESC, "student_enrollment_id" ASC, "term_name" ASC`;
  }
}


type OutstandingFeesInput = {
  sort?: ColumnSort;
  schoolId: string;
  search?: string;
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
  academicYearId?: string;
  installmentName?: string;
  dueBefore?: Date;
  searchInstallmentNames?: boolean;
  page: number;
  pageSize: number;
  allowedClassSections?: Array<{
    academicYearId: string;
    classId: string;
    sectionId: string;
  }>;
};

export const outstandingFeesService = {
  async summary(input: Omit<OutstandingFeesInput, "page" | "pageSize">) {
    const filters = {
      schoolId: input.schoolId,
      search: input.search,
      syllabusId: input.syllabusId,
      branchId: input.branchId,
      classId: input.classId,
      sectionId: input.sectionId,
      academicYearId: input.academicYearId,
      installmentName: input.installmentName,
      dueBefore: input.dueBefore,
      searchInstallmentNames: input.searchInstallmentNames,
      allowedClassSections: input.allowedClassSections,
    };

    const [total, aggregate] = await Promise.all([
      outstandingFeesRepository.count(filters),
      outstandingFeesRepository.aggregate(filters),
    ]);

    const totalPayable = Number(aggregate._sum.payableAmount ?? 0);
    const totalConcession = Number(aggregate._sum.concession ?? 0);
    const totalPaid = Number(aggregate._sum.paidAmount ?? 0);

    return {
      installmentCount: total,
      totalPayable,
      totalConcession,
      totalPaid,
      outstanding: Math.max(0, totalPayable - totalPaid),
    };
  },


  async list(input: OutstandingFeesInput) {
    const {
      schoolId,
      search,
      syllabusId,
      branchId,
      classId,
      sectionId,
      academicYearId,
      installmentName,
      dueBefore,
      searchInstallmentNames,
      page,
      pageSize,
      allowedClassSections,
    } = input;

    const filters = {
      schoolId,
      search,
      syllabusId,
      branchId,
      classId,
      sectionId,
      academicYearId,
      installmentName,
      dueBefore,
      searchInstallmentNames,
      allowedClassSections,
    };

    const [rows, total, aggregate] =
      await Promise.all([
        outstandingFeesRepository.list(
          filters,
          page,
          pageSize,
          input.sort,
        ),

        outstandingFeesRepository.count(
          filters,
        ),

        outstandingFeesRepository.aggregate(
          filters,
        ),
      ]);

    const mappedRows = rows.map(
      (installment) => {
        const amount =
          Number(installment.amount);

        const concession =
          Number(installment.concession);

        const payableAmount =
          Number(
            installment.payableAmount,
          );

        const paidAmount =
          Number(installment.paidAmount);

        const outstanding =
          Math.max(
            0,
            payableAmount - paidAmount,
          );

        const enrollment =
          installment.studentFeeItem
            .studentFee.studentEnrollment;

        return {
          id: installment.id,

          installmentName:
            installment.name,

          dueDate:
            installment.dueDate,

          status:
            installment.status,

          amount,
          concession,
          payableAmount,
          paidAmount,
          outstanding,

          feeCategory:
            installment.studentFeeItem
              .feeCategory,

          student: {
            id: enrollment.student.id,
            admissionNo:
              enrollment.student.admissionNo,
            fullName:
              enrollment.student.fullName,
          },

          class: enrollment.class,

          section:
            enrollment.section,

          rollNo:
            enrollment.rollNo,

          studentFeeId:
            installment.studentFeeItem
              .studentFee.id,

          studentEnrollmentId:
            enrollment.id,

          feePlan:
            installment.studentFeeItem
              .studentFee.feePlan,
        };
      },
    );

    const totalPayable =
      Number(
        aggregate._sum.payableAmount ?? 0,
      );

    const totalConcession =
      Number(
        aggregate._sum.concession ?? 0,
      );

    const totalPaid =
      Number(
        aggregate._sum.paidAmount ?? 0,
      );

    const outstanding =
      Math.max(
        0,
        totalPayable - totalPaid,
      );

    return {
      rows: mappedRows,

      summary: {
        installmentCount: total,
        totalPayable,
        totalConcession,
        totalPaid,
        outstanding,
      },

      pagination: {
        page,
        pageSize,
        total,
        totalPages:
          Math.ceil(total / pageSize),
      },
    };
  },

  async listTerms(
    input: OutstandingFeesInput & {
      statusFilter?: OutstandingStatusFilter;
    },
  ) {
    const {
      schoolId,
      search,
      syllabusId,
      branchId,
      classId,
      sectionId,
      academicYearId,
      installmentName,
      statusFilter = "ALL",
      page,
      pageSize,
      sort,
      allowedClassSections,
    } = input;

    if (allowedClassSections && allowedClassSections.length === 0) {
      return {
        rows: [],
        summary: {
          studentCount: 0,
          termCount: 0,
          overdueTermCount: 0,
          overdueStudentCount: 0,
          overdueAmount: 0,
          partialTermCount: 0,
          pendingTermCount: 0,
          installmentCount: 0,
          totalPayable: 0,
          totalConcession: 0,
          totalPaid: 0,
          outstanding: 0,
        },
        pagination: { page, pageSize, total: 0, totalPages: 0 },
      };
    }

    const todayKey = indiaDateRange().dateUtc.toISOString().slice(0, 10);
    const trimmedTerm = installmentName?.trim() || null;
    const trimmedSearch = search?.trim() || null;
    const offset = (page - 1) * pageSize;

    const scopeSql = allowedClassSections
      ? Prisma.sql`AND (${Prisma.join(
          allowedClassSections.map(
            (scope) =>
              Prisma.sql`(se."academicYearId" = ${scope.academicYearId} AND se."classId" = ${scope.classId} AND se."sectionId" = ${scope.sectionId})`,
          ),
          " OR ",
        )})`
      : Prisma.empty;

    const statusWhere =
      statusFilter === "OVERDUE"
        ? Prisma.sql`WHERE overdue_days > 0`
        : statusFilter === "PARTIAL"
          ? Prisma.sql`WHERE status = 'PARTIAL'`
          : statusFilter === "PENDING"
            ? Prisma.sql`WHERE status = 'PENDING'`
            : Prisma.empty;

    const baseCte = Prisma.sql`
      WITH raw_items AS (
        SELECT
          sfi.id,
          btrim(COALESCE(NULLIF(sfi.name, ''), 'Term')) AS term_name,
          sfi.amount,
          sfi.concession,
          sfi."payableAmount" AS payable_amount,
          sfi."paidAmount" AS paid_amount,
          sfi."dueDate" AS due_date,
          sf."studentEnrollmentId" AS student_enrollment_id,
          sfitem."feeCategoryId" AS fee_category_id,
          fp.name AS fee_plan_name,
          ay.name AS academic_year_name,
          s.id AS student_id,
          s."admissionNo" AS admission_no,
          s."fullName" AS full_name,
          cl.id AS class_id,
          cl.name AS class_name,
          cl."displayOrder" AS class_order,
          sec.id AS section_id,
          sec.name AS section_name,
          se."rollNo" AS roll_no
        FROM "StudentFeeInstallment" sfi
        JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
        JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
        JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
        JOIN "AcademicYear" ay ON ay.id = fp."academicYearId"
        JOIN "StudentEnrollment" se ON se.id = sf."studentEnrollmentId"
        JOIN "Student" s ON s.id = se."studentId"
        JOIN "Class" cl ON cl.id = se."classId"
        JOIN "AcademicBranch" ab ON ab.id = cl."branchId"
        JOIN "Section" sec ON sec.id = se."sectionId"
        WHERE sf."schoolId" = ${schoolId}
          AND sf.active = true
          AND s.status IN ('ACTIVE', 'ALUMNI')
          AND sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."payableAmount" > sfi."paidAmount"
          ${academicYearId ? Prisma.sql`AND fp."academicYearId" = ${academicYearId}` : Prisma.empty}
          ${syllabusId ? Prisma.sql`AND ab."syllabusId" = ${syllabusId}` : Prisma.empty}
          ${branchId ? Prisma.sql`AND cl."branchId" = ${branchId}` : Prisma.empty}
          ${classId ? Prisma.sql`AND se."classId" = ${classId}` : Prisma.empty}
          ${sectionId ? Prisma.sql`AND se."sectionId" = ${sectionId}` : Prisma.empty}
          ${trimmedTerm ? Prisma.sql`AND btrim(sfi.name) = ${trimmedTerm}` : Prisma.empty}
          ${trimmedSearch
            ? Prisma.sql`AND (
                position(lower(${trimmedSearch}) in lower(COALESCE(s."fullName", ''))) > 0
                OR position(lower(${trimmedSearch}) in lower(s."admissionNo")) > 0
                OR position(lower(${trimmedSearch}) in lower(COALESCE(sfi.name, ''))) > 0
              )`
            : Prisma.empty}
          ${scopeSql}
      ),
      grouped_terms AS (
        SELECT
          student_enrollment_id,
          term_name,
          MIN(due_date) AS due_date_raw,
          to_char(MIN(due_date), 'YYYY-MM-DD') AS due_date,
          GREATEST(0, (${todayKey}::date - MIN(due_date)))::int AS overdue_days,
          CASE WHEN SUM(paid_amount) > 0.005 THEN 'PARTIAL' ELSE 'PENDING' END AS status,
          SUM(amount)::float8 AS amount,
          SUM(concession)::float8 AS concession,
          SUM(payable_amount)::float8 AS payable_amount,
          SUM(paid_amount)::float8 AS paid_amount,
          GREATEST(0, SUM(payable_amount) - SUM(paid_amount))::float8 AS outstanding,
          COUNT(*)::int AS item_count,
          COUNT(DISTINCT fee_category_id)::int AS category_count,
          ARRAY_AGG(DISTINCT fee_plan_name ORDER BY fee_plan_name) AS fee_plan_names,
          (ARRAY_AGG(academic_year_name ORDER BY due_date ASC))[1] AS academic_year_name,
          (ARRAY_AGG(student_id ORDER BY due_date ASC))[1] AS student_id,
          (ARRAY_AGG(admission_no ORDER BY due_date ASC))[1] AS admission_no,
          (ARRAY_AGG(full_name ORDER BY due_date ASC))[1] AS full_name,
          (ARRAY_AGG(class_id ORDER BY due_date ASC))[1] AS class_id,
          (ARRAY_AGG(class_name ORDER BY due_date ASC))[1] AS class_name,
          (ARRAY_AGG(class_order ORDER BY due_date ASC))[1] AS class_order,
          (ARRAY_AGG(section_id ORDER BY due_date ASC))[1] AS section_id,
          (ARRAY_AGG(section_name ORDER BY due_date ASC))[1] AS section_name,
          (ARRAY_AGG(roll_no ORDER BY due_date ASC))[1] AS roll_no
        FROM raw_items
        GROUP BY student_enrollment_id, term_name
      ),
      filtered_terms AS (
        SELECT * FROM grouped_terms
        ${statusWhere}
      )
    `;

    const orderSql = termOrderSql(sort);

    const [summaryRows, groupRows] = await Promise.all([
      prisma.$queryRaw<TermSummaryRow[]>(Prisma.sql`
        ${baseCte}
        SELECT
          COUNT(DISTINCT student_id)::int AS student_count,
          COUNT(*)::int AS term_count,
          COUNT(*) FILTER (WHERE overdue_days > 0)::int AS overdue_term_count,
          COUNT(DISTINCT student_id) FILTER (WHERE overdue_days > 0)::int AS overdue_student_count,
          COALESCE(SUM(outstanding) FILTER (WHERE overdue_days > 0), 0)::float8 AS overdue_amount,
          COUNT(*) FILTER (WHERE status = 'PARTIAL')::int AS partial_term_count,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_term_count,
          COALESCE(SUM(item_count), 0)::int AS installment_count,
          COALESCE(SUM(payable_amount), 0)::float8 AS total_payable,
          COALESCE(SUM(concession), 0)::float8 AS total_concession,
          COALESCE(SUM(paid_amount), 0)::float8 AS total_paid,
          COALESCE(SUM(outstanding), 0)::float8 AS total_outstanding
        FROM filtered_terms
      `),
      prisma.$queryRaw<TermGroupRow[]>(Prisma.sql`
        ${baseCte}
        SELECT
          student_enrollment_id,
          term_name,
          due_date,
          overdue_days,
          status,
          amount,
          concession,
          payable_amount,
          paid_amount,
          outstanding,
          item_count,
          category_count,
          fee_plan_names,
          academic_year_name,
          student_id,
          admission_no,
          full_name,
          class_id,
          class_name,
          class_order,
          section_id,
          section_name,
          roll_no
        FROM filtered_terms
        ${orderSql}
        LIMIT ${pageSize} OFFSET ${offset}
      `),
    ]);

    const summaryRow = summaryRows[0];
    const itemsByKey = new Map<
      string,
      Array<{
        id: string;
        name: string;
        sequence: number;
        dueDate: string;
        amount: number;
        concession: number;
        payableAmount: number;
        paidAmount: number;
        outstanding: number;
        status: "PENDING" | "PARTIAL";
        feePlanId: string;
        feePlanName: string;
        feeCategoryId: string;
        feeCategoryName: string;
      }>
    >();

    if (groupRows.length > 0) {
      const pairsSql = Prisma.join(
        groupRows.map(
          (row) => Prisma.sql`(${row.student_enrollment_id}, ${row.term_name})`,
        ),
        ", ",
      );
      const detailItems = await prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          term_name: string;
          sequence: number;
          due_date: string;
          amount: number;
          concession: number;
          payable_amount: number;
          paid_amount: number;
          status: "PENDING" | "PARTIAL";
          student_enrollment_id: string;
          fee_plan_id: string;
          fee_plan_name: string;
          fee_category_id: string;
          fee_category_name: string;
        }>
      >(Prisma.sql`
        SELECT
          sfi.id,
          sfi.name,
          btrim(COALESCE(NULLIF(sfi.name, ''), 'Term')) AS term_name,
          sfi.sequence,
          to_char(sfi."dueDate", 'YYYY-MM-DD') AS due_date,
          sfi.amount::float8 AS amount,
          sfi.concession::float8 AS concession,
          sfi."payableAmount"::float8 AS payable_amount,
          sfi."paidAmount"::float8 AS paid_amount,
          sfi.status::text AS status,
          sf."studentEnrollmentId" AS student_enrollment_id,
          fp.id AS fee_plan_id,
          fp.name AS fee_plan_name,
          fc.id AS fee_category_id,
          fc.name AS fee_category_name
        FROM "StudentFeeInstallment" sfi
        JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
        JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
        JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
        JOIN "FeeCategory" fc ON fc.id = sfitem."feeCategoryId"
        WHERE sf."schoolId" = ${schoolId}
          AND sf.active = true
          AND sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."payableAmount" > sfi."paidAmount"
          ${academicYearId ? Prisma.sql`AND fp."academicYearId" = ${academicYearId}` : Prisma.empty}
          AND (sf."studentEnrollmentId", btrim(COALESCE(NULLIF(sfi.name, ''), 'Term'))) IN (${pairsSql})
        ORDER BY sfi."dueDate" ASC, sfi.sequence ASC, fc.name ASC, sfi.id ASC
      `);

      for (const item of detailItems) {
        const payableAmount = Number(item.payable_amount);
        const paidAmount = Number(item.paid_amount);
        const outstanding = Math.max(0, payableAmount - paidAmount);
        if (outstanding <= 0) continue;
        const key = `${item.student_enrollment_id}::${item.term_name}`;
        const bucket = itemsByKey.get(key) ?? [];
        bucket.push({
          id: item.id,
          name: item.name,
          sequence: Number(item.sequence ?? 0),
          dueDate: item.due_date,
          amount: Number(item.amount),
          concession: Number(item.concession),
          payableAmount,
          paidAmount,
          outstanding,
          status: item.status === "PARTIAL" ? "PARTIAL" : "PENDING",
          feePlanId: item.fee_plan_id,
          feePlanName: item.fee_plan_name,
          feeCategoryId: item.fee_category_id,
          feeCategoryName: item.fee_category_name,
        });
        itemsByKey.set(key, bucket);
      }
    }

    const totalTerms = Number(summaryRow?.term_count ?? 0);

    return {
      rows: groupRows.map((row) => {
        const key = `${row.student_enrollment_id}::${row.term_name}`;
        return {
          id: key,
          studentEnrollmentId: row.student_enrollment_id,
          termName: row.term_name,
          dueDate: row.due_date,
          overdueDays: Number(row.overdue_days ?? 0),
          status: row.status,
          amount: Number(row.amount ?? 0),
          concession: Number(row.concession ?? 0),
          payableAmount: Number(row.payable_amount ?? 0),
          paidAmount: Number(row.paid_amount ?? 0),
          outstanding: Number(row.outstanding ?? 0),
          itemCount: Number(row.item_count ?? 0),
          categoryCount: Number(row.category_count ?? 0),
          feePlanNames: Array.isArray(row.fee_plan_names) ? row.fee_plan_names : [],
          academicYearName: row.academic_year_name,
          student: {
            id: row.student_id,
            admissionNo: row.admission_no,
            fullName: row.full_name,
          },
          class: {
            id: row.class_id,
            name: row.class_name,
          },
          section: {
            id: row.section_id,
            name: row.section_name,
          },
          rollNo: row.roll_no,
          items: itemsByKey.get(key) ?? [],
        };
      }),
      summary: {
        studentCount: Number(summaryRow?.student_count ?? 0),
        termCount: totalTerms,
        overdueTermCount: Number(summaryRow?.overdue_term_count ?? 0),
        overdueStudentCount: Number(summaryRow?.overdue_student_count ?? 0),
        overdueAmount: Number(summaryRow?.overdue_amount ?? 0),
        partialTermCount: Number(summaryRow?.partial_term_count ?? 0),
        pendingTermCount: Number(summaryRow?.pending_term_count ?? 0),
        installmentCount: Number(summaryRow?.installment_count ?? 0),
        totalPayable: Number(summaryRow?.total_payable ?? 0),
        totalConcession: Number(summaryRow?.total_concession ?? 0),
        totalPaid: Number(summaryRow?.total_paid ?? 0),
        outstanding: Number(summaryRow?.total_outstanding ?? 0),
      },
      pagination: {
        page,
        pageSize,
        total: totalTerms,
        totalPages: Math.ceil(totalTerms / pageSize),
      },
    };
  },
};
