import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { indiaDateRange } from "./fee-date-range";
import { getFeeStudentHealthByTerm } from "./fee-student-health.service";

function money(value: unknown) {
  return Number(value ?? 0);
}

function intCount(value: unknown) {
  return Number(value ?? 0);
}

export function feePaymentAcademicYearFilter(academicYearId?: string): Prisma.FeePaymentWhereInput {
  if (!academicYearId) return {};
  return {
    allocations: { some: {
      studentFeeInstallment: { studentFeeItem: { studentFee: { feePlan: { academicYearId } } } },
    } },
  };
}

type PaymentWindowRow = {
  today_amount: number | string;
  today_count: number | bigint;
  month_amount: number | string;
  month_count: number | bigint;
  prev_month_amount: number | string;
  prev_month_count: number | bigint;
};

type InstallmentAggregateRow = {
  total_amount: number | string;
  total_rte_waiver: number | string;
  total_concession: number | string;
  total_payable: number | string;
  total_paid: number | string;
  installment_count: number | bigint;
  pending_count: number | bigint;
  partial_count: number | bigint;
  paid_count: number | bigint;
  waived_count: number | bigint;
  age_current_count: number | bigint;
  age_current_amount: number | string;
  age_31_60_count: number | bigint;
  age_31_60_amount: number | string;
  age_61_90_count: number | bigint;
  age_61_90_amount: number | string;
  age_over_90_count: number | bigint;
  age_over_90_amount: number | string;
};

async function queryPaymentWindowTotals(
  schoolId: string,
  academicYearId: string,
  now: Date,
) {
  const { todayStart, tomorrowStart, monthStart, previousMonthStart } = indiaDateRange(now);
  const [row] = await prisma.$queryRaw<PaymentWindowRow[]>`
    SELECT
      COALESCE(SUM(p.amount) FILTER (WHERE p."paymentDate" >= ${todayStart} AND p."paymentDate" < ${tomorrowStart}), 0)::float8 AS today_amount,
      COUNT(*) FILTER (WHERE p."paymentDate" >= ${todayStart} AND p."paymentDate" < ${tomorrowStart})::int AS today_count,
      COALESCE(SUM(p.amount) FILTER (WHERE p."paymentDate" >= ${monthStart} AND p."paymentDate" < ${tomorrowStart}), 0)::float8 AS month_amount,
      COUNT(*) FILTER (WHERE p."paymentDate" >= ${monthStart} AND p."paymentDate" < ${tomorrowStart})::int AS month_count,
      COALESCE(SUM(p.amount) FILTER (WHERE p."paymentDate" >= ${previousMonthStart} AND p."paymentDate" < ${monthStart}), 0)::float8 AS prev_month_amount,
      COUNT(*) FILTER (WHERE p."paymentDate" >= ${previousMonthStart} AND p."paymentDate" < ${monthStart})::int AS prev_month_count
    FROM "FeePayment" p
    WHERE p."schoolId" = ${schoolId}
      AND p.status = 'SUCCESS'
      AND p."paymentDate" >= ${previousMonthStart}
      AND p."paymentDate" < ${tomorrowStart}
      AND EXISTS (
        SELECT 1
        FROM "FeePaymentAllocation" fpa
        JOIN "StudentFeeInstallment" sfi ON sfi.id = fpa."studentFeeInstallmentId"
        JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
        JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
        JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
        WHERE fpa."paymentId" = p.id
          AND fp."academicYearId" = ${academicYearId}
      )
  `;

  return {
    today: money(row?.today_amount),
    todayPaymentCount: intCount(row?.today_count),
    thisMonth: money(row?.month_amount),
    thisMonthPaymentCount: intCount(row?.month_count),
    previousMonth: money(row?.prev_month_amount),
    previousMonthPaymentCount: intCount(row?.prev_month_count),
  };
}

async function queryInstallmentSummaryAndAgeing(
  schoolId: string,
  academicYearId: string,
  todayDateUtc: Date,
) {
  const [row] = await prisma.$queryRaw<InstallmentAggregateRow[]>`
    SELECT
      COALESCE(SUM(sfi.amount), 0)::float8 AS total_amount,
      COALESCE(SUM(sfi."rteWaiver"), 0)::float8 AS total_rte_waiver,
      COALESCE(SUM(sfi.concession), 0)::float8 AS total_concession,
      COALESCE(SUM(sfi."payableAmount"), 0)::float8 AS total_payable,
      COALESCE(SUM(sfi."paidAmount"), 0)::float8 AS total_paid,
      COUNT(*)::int AS installment_count,
      COUNT(*) FILTER (WHERE sfi.status = 'PENDING')::int AS pending_count,
      COUNT(*) FILTER (WHERE sfi.status = 'PARTIAL')::int AS partial_count,
      COUNT(*) FILTER (WHERE sfi.status = 'PAID')::int AS paid_count,
      COUNT(*) FILTER (WHERE sfi.status = 'WAIVED')::int AS waived_count,
      COUNT(*) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) <= 30
      )::int AS age_current_count,
      COALESCE(SUM(GREATEST(0, sfi."payableAmount" - sfi."paidAmount")) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) <= 30
      ), 0)::float8 AS age_current_amount,
      COUNT(*) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) BETWEEN 31 AND 60
      )::int AS age_31_60_count,
      COALESCE(SUM(GREATEST(0, sfi."payableAmount" - sfi."paidAmount")) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) BETWEEN 31 AND 60
      ), 0)::float8 AS age_31_60_amount,
      COUNT(*) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) BETWEEN 61 AND 90
      )::int AS age_61_90_count,
      COALESCE(SUM(GREATEST(0, sfi."payableAmount" - sfi."paidAmount")) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) BETWEEN 61 AND 90
      ), 0)::float8 AS age_61_90_amount,
      COUNT(*) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) > 90
      )::int AS age_over_90_count,
      COALESCE(SUM(GREATEST(0, sfi."payableAmount" - sfi."paidAmount")) FILTER (
        WHERE sfi.status IN ('PENDING', 'PARTIAL')
          AND sfi."dueDate" < ${todayDateUtc}
          AND (${todayDateUtc}::date - sfi."dueDate"::date) > 90
      ), 0)::float8 AS age_over_90_amount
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
  `;

  const totalPayable = money(row?.total_payable);
  const totalPaid = money(row?.total_paid);

  return {
    summary: {
      totalAmount: money(row?.total_amount),
      totalRteWaiver: money(row?.total_rte_waiver),
      totalConcession: money(row?.total_concession),
      totalPayable,
      totalPaid,
      outstanding: Math.max(0, totalPayable - totalPaid),
      pendingCount: intCount(row?.pending_count),
      partialCount: intCount(row?.partial_count),
      paidCount: intCount(row?.paid_count),
      waivedCount: intCount(row?.waived_count),
      installmentCount: intCount(row?.installment_count),
      collectionEfficiency: totalPayable > 0
        ? Math.round((totalPaid / totalPayable) * 1000) / 10
        : 0,
    },
    ageing: {
      current: {
        count: intCount(row?.age_current_count),
        amount: money(row?.age_current_amount),
      },
      days31To60: {
        count: intCount(row?.age_31_60_count),
        amount: money(row?.age_31_60_amount),
      },
      days61To90: {
        count: intCount(row?.age_61_90_count),
        amount: money(row?.age_61_90_amount),
      },
      over90: {
        count: intCount(row?.age_over_90_count),
        amount: money(row?.age_over_90_amount),
      },
    },
  };
}

export async function getFeeCollectionTotals(schoolId: string, academicYearId: string, now = new Date()) {
  const totals = await queryPaymentWindowTotals(schoolId, academicYearId, now);
  return {
    today: totals.today,
    todayPaymentCount: totals.todayPaymentCount,
    thisMonth: totals.thisMonth,
    thisMonthPaymentCount: totals.thisMonthPaymentCount,
  };
}

/**
 * Lightweight 2-query summary for mobile/home cards that do not need
 * recent payments, payment mode breakdown, expenses, or ageing buckets.
 */
export async function getFeeDashboardSummary(
  schoolId: string,
  academicYearId: string,
  now = new Date(),
) {
  const { dateUtc: todayStart } = indiaDateRange(now);
  const [collection, { summary }] = await Promise.all([
    queryPaymentWindowTotals(schoolId, academicYearId, now),
    queryInstallmentSummaryAndAgeing(schoolId, academicYearId, todayStart),
  ]);
  return {
    collection: {
      today: collection.today,
      todayPaymentCount: collection.todayPaymentCount,
      thisMonth: collection.thisMonth,
      thisMonthPaymentCount: collection.thisMonthPaymentCount,
    },
    summary: {
      outstanding: summary.outstanding,
      collectionEfficiency: summary.collectionEfficiency,
    },
  };
}

export async function getFeeDashboard(
  schoolId: string,
  academicYearId?: string,
) {
  if (!academicYearId) {
    const current = await prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true },
    });
    if (!current) throw new Error("No active academic year. Select an academic year first.");
    academicYearId = current.id;
  }
  const academicYearPaymentFilter = feePaymentAcademicYearFilter(academicYearId);
  const now = new Date();
  const { dateUtc: todayStart, tomorrowStart: todayEnd, monthStart } = indiaDateRange(now);

  const [
    paymentTotals,
    installmentData,
    paymentModeGroups,
    recentPayments,
    monthExpenses,
    studentHealth,
  ] = await Promise.all([
    queryPaymentWindowTotals(schoolId, academicYearId, now),
    queryInstallmentSummaryAndAgeing(schoolId, academicYearId, todayStart),
    prisma.feePayment.groupBy({
      by: ["paymentMode"],
      where: {
        schoolId,
        status: "SUCCESS",
        ...academicYearPaymentFilter,
        paymentDate: { gte: monthStart, lt: todayEnd },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.feePayment.findMany({
      where: {
        schoolId,
        status: "SUCCESS",
        ...academicYearPaymentFilter,
      },
      orderBy: { paymentDate: "desc" },
      take: 10,
      select: {
        id: true,
        receiptNo: true,
        paymentDate: true,
        amount: true,
        paymentMode: true,
        studentEnrollment: {
          select: {
            student: { select: { admissionNo: true, fullName: true } },
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
      },
    }),
    prisma.expense.aggregate({
      where: {
        schoolId,
        status: "POSTED",
        expenseDate: { gte: monthStart, lt: todayEnd },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    getFeeStudentHealthByTerm(schoolId, academicYearId),
  ]);

  const paymentModes = Object.fromEntries(
    paymentModeGroups.map((group) => [
      group.paymentMode,
      { count: group._count.id, amount: money(group._sum.amount) },
    ]),
  );

  return {
    academicYearId,
    summary: installmentData.summary,
    studentHealth,
    collection: {
      today: paymentTotals.today,
      todayPaymentCount: paymentTotals.todayPaymentCount,
      thisMonth: paymentTotals.thisMonth,
      thisMonthPaymentCount: paymentTotals.thisMonthPaymentCount,
      previousMonth: paymentTotals.previousMonth,
      previousMonthPaymentCount: paymentTotals.previousMonthPaymentCount,
      thisMonthExpenses: money(monthExpenses._sum.amount),
      thisMonthExpenseCount: monthExpenses._count.id,
      netCashFlow: paymentTotals.thisMonth - money(monthExpenses._sum.amount),
    },
    ageing: installmentData.ageing,
    paymentModes,
    recentPayments,
  };
}
