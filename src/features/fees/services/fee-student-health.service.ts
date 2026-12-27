import { prisma } from "@/lib/prisma";

import type {
  FeeStudentHealthSummary,
  StudentFeeHealthBucket,
} from "./fee-student-health.core";

type AllStudentsHealthRow = {
  total_students: number | bigint;
  paid_count: number | bigint;
  partial_count: number | bigint;
  pending_count: number | bigint;
  waived_count: number | bigint;
  total_payable: number | string;
  total_paid: number | string;
};

type TermStudentsHealthRow = AllStudentsHealthRow & {
  term_name: string;
};

function num(value: unknown) {
  return Number(value ?? 0);
}

function toBucket(
  key: string,
  label: string,
  row: AllStudentsHealthRow | undefined,
): StudentFeeHealthBucket {
  const totalPayable = num(row?.total_payable);
  const totalPaid = num(row?.total_paid);
  return {
    key,
    label,
    totalStudents: num(row?.total_students),
    paidCount: num(row?.paid_count),
    partialCount: num(row?.partial_count),
    pendingCount: num(row?.pending_count),
    waivedCount: num(row?.waived_count),
    totalPayable,
    totalPaid,
    outstanding: Math.max(0, totalPayable - totalPaid),
    collectionEfficiency:
      totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 1000) / 10 : 0,
  };
}

/**
 * Computes student-level Fee Health (Paid / Partial / Pending / Waived student counts)
 * across all terms combined and separately for every distinct installment/term name
 * in the selected academic year.
 *
 * Every student is counted exactly once per scope (classified by their combined payable
 * vs paid amounts for that scope).
 */
export async function getFeeStudentHealthByTerm(
  schoolId: string,
  academicYearId: string,
): Promise<FeeStudentHealthSummary> {
  const [allRows, termRows] = await Promise.all([
    prisma.$queryRaw<AllStudentsHealthRow[]>`
      WITH per_student AS (
        SELECT
          se."studentId" AS student_id,
          COALESCE(SUM(sfi."payableAmount"), 0)::float8 AS payable,
          COALESCE(SUM(sfi."paidAmount"), 0)::float8 AS paid,
          BOOL_AND(sfi.status = 'WAIVED') AS all_waived,
          BOOL_OR(sfi.status <> 'WAIVED') AS has_non_waived
        FROM "StudentFeeInstallment" sfi
        JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
        JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
        JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
        JOIN "StudentEnrollment" se ON se.id = sf."studentEnrollmentId"
        JOIN "Student" s ON s.id = se."studentId"
        WHERE sf."schoolId" = ${schoolId}
          AND sf.active = true
          AND fp."academicYearId" = ${academicYearId}
          AND s.status IN ('ACTIVE', 'ALUMNI')
        GROUP BY se."studentId"
      )
      SELECT
        COUNT(*)::int AS total_students,
        COUNT(*) FILTER (WHERE all_waived OR (payable <= 0 AND NOT has_non_waived))::int AS waived_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid >= payable - 0.005)::int AS paid_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid < payable - 0.005 AND paid > 0.005)::int AS partial_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid <= 0.005 AND payable > 0)::int AS pending_count,
        COALESCE(SUM(payable), 0)::float8 AS total_payable,
        COALESCE(SUM(paid), 0)::float8 AS total_paid
      FROM per_student
    `,
    prisma.$queryRaw<TermStudentsHealthRow[]>`
      WITH per_term_student AS (
        SELECT
          btrim(sfi.name) AS term_name,
          se."studentId" AS student_id,
          MIN(sfi."dueDate") AS earliest_due,
          COALESCE(SUM(sfi."payableAmount"), 0)::float8 AS payable,
          COALESCE(SUM(sfi."paidAmount"), 0)::float8 AS paid,
          BOOL_AND(sfi.status = 'WAIVED') AS all_waived,
          BOOL_OR(sfi.status <> 'WAIVED') AS has_non_waived
        FROM "StudentFeeInstallment" sfi
        JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
        JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
        JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
        JOIN "StudentEnrollment" se ON se.id = sf."studentEnrollmentId"
        JOIN "Student" s ON s.id = se."studentId"
        WHERE sf."schoolId" = ${schoolId}
          AND sf.active = true
          AND fp."academicYearId" = ${academicYearId}
          AND s.status IN ('ACTIVE', 'ALUMNI')
          AND NULLIF(btrim(COALESCE(sfi.name, '')), '') IS NOT NULL
        GROUP BY btrim(sfi.name), se."studentId"
      )
      SELECT
        term_name,
        COUNT(*)::int AS total_students,
        COUNT(*) FILTER (WHERE all_waived OR (payable <= 0 AND NOT has_non_waived))::int AS waived_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid >= payable - 0.005)::int AS paid_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid < payable - 0.005 AND paid > 0.005)::int AS partial_count,
        COUNT(*) FILTER (WHERE NOT (all_waived OR (payable <= 0 AND NOT has_non_waived)) AND paid <= 0.005 AND payable > 0)::int AS pending_count,
        COALESCE(SUM(payable), 0)::float8 AS total_payable,
        COALESCE(SUM(paid), 0)::float8 AS total_paid
      FROM per_term_student
      GROUP BY term_name
      ORDER BY MIN(earliest_due) ASC, term_name ASC
    `,
  ]);

  return {
    all: toBucket("ALL", "All terms", allRows[0]),
    terms: termRows.map((row) => toBucket(row.term_name, row.term_name, row)),
  };
}
