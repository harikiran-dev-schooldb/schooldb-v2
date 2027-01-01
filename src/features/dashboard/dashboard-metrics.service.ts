import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { contactValuePresentSql } from "@/features/privacy/server-contact-sql";

import {
  buildTopAndLowestClasses,
  computeUnmarkedSections,
  sectionKey,
  shiftIsoDate,
  type ClassAttendanceStat,
  type DailyAttendancePoint,
  type DailyCollectionPoint,
  type DashboardAttendanceInsights,
  type DashboardComplianceSummary,
} from "./dashboard-metrics.core";

type TeacherScope = Array<{ classId: string; sectionId: string }> | null;

function teacherScopeSql(scope: TeacherScope, alias: string): Prisma.Sql {
  if (!scope) return Prisma.empty;
  if (scope.length === 0) return Prisma.sql`AND FALSE`;
  const clauses = scope.map(
    (entry) =>
      Prisma.sql`(${Prisma.raw(alias)}."classId" = ${entry.classId} AND ${Prisma.raw(alias)}."sectionId" = ${entry.sectionId})`,
  );
  return Prisma.sql`AND (${Prisma.join(clauses, " OR ")})`;
}

type DailyAttendanceRow = {
  attendance_date: string;
  total_count: number | bigint;
  attended_count: number | bigint;
};

type TodayClassRow = {
  class_id: string;
  class_name: string;
  total_count: number | bigint;
  attended_count: number | bigint;
};

type ActiveSectionRow = {
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
  student_count: number | bigint;
};

type MarkedSectionRow = {
  class_id: string;
  section_id: string;
};

type DailyCollectionRow = {
  payment_date: string;
  total_amount: number | string;
  payment_count: number | bigint;
};

type ComplianceAggregateRow = {
  total_students: number | bigint;
  udise_core_ready: number | bigint;
  apaar_ready: number | bigint;
  pen_ready: number | bigint;
};

export async function getDashboardAttendanceTrendAndInsights({
  schoolId,
  academicYearId,
  todayIso,
  lateCountsAsPresent,
  teacherScope,
}: {
  schoolId: string;
  academicYearId: string;
  todayIso: string;
  lateCountsAsPresent: boolean;
  teacherScope: TeacherScope;
}): Promise<{
  trend: DailyAttendancePoint[];
  insights: DashboardAttendanceInsights;
}> {
  const startIso = shiftIsoDate(todayIso, -29);
  const attendedExpr = lateCountsAsPresent
    ? Prisma.sql`a.status IN ('PRESENT', 'LATE')`
    : Prisma.sql`a.status = 'PRESENT'`;
  const sessionScope = teacherScopeSql(teacherScope, "ats");
  const enrollmentScope = teacherScopeSql(teacherScope, "se");
  const todayDate = new Date(`${todayIso}T00:00:00.000Z`);

  const [dailyRows, todayClassRows, activeSectionRows, markedSectionRows, incompleteSessionsToday] =
    await Promise.all([
      prisma.$queryRaw<DailyAttendanceRow[]>`
        SELECT
          to_char(ats."attendanceDate", 'YYYY-MM-DD') AS attendance_date,
          COUNT(a.id)::int AS total_count,
          COUNT(a.id) FILTER (WHERE ${attendedExpr})::int AS attended_count
        FROM "AttendanceSession" ats
        JOIN "Attendance" a ON a."sessionId" = ats.id AND a."schoolId" = ${schoolId}
        WHERE ats."schoolId" = ${schoolId}
          AND ats."academicYearId" = ${academicYearId}
          AND ats."attendanceDate" >= ${startIso}::date
          AND ats."attendanceDate" <= ${todayIso}::date
          ${sessionScope}
        GROUP BY ats."attendanceDate"
        ORDER BY ats."attendanceDate" ASC
      `,
      prisma.$queryRaw<TodayClassRow[]>`
        SELECT
          c.id AS class_id,
          c.name AS class_name,
          COUNT(a.id)::int AS total_count,
          COUNT(a.id) FILTER (WHERE ${attendedExpr})::int AS attended_count
        FROM "AttendanceSession" ats
        JOIN "Attendance" a ON a."sessionId" = ats.id AND a."schoolId" = ${schoolId}
        JOIN "Class" c ON c.id = ats."classId"
        WHERE ats."schoolId" = ${schoolId}
          AND ats."academicYearId" = ${academicYearId}
          AND ats."attendanceDate" = ${todayIso}::date
          ${sessionScope}
        GROUP BY c.id, c.name
      `,
      prisma.$queryRaw<ActiveSectionRow[]>`
        SELECT
          c.id AS class_id,
          c.name AS class_name,
          sec.id AS section_id,
          sec.name AS section_name,
          COUNT(se.id)::int AS student_count
        FROM "StudentEnrollment" se
        JOIN "Student" s ON s.id = se."studentId"
        JOIN "Class" c ON c.id = se."classId"
        JOIN "Section" sec ON sec.id = se."sectionId"
        WHERE se."schoolId" = ${schoolId}
          AND se."academicYearId" = ${academicYearId}
          AND se.active = true
          AND s.status = 'ACTIVE'
          AND c.active = true
          AND sec.active = true
          ${enrollmentScope}
        GROUP BY c.id, c.name, sec.id, sec.name
      `,
      prisma.$queryRaw<MarkedSectionRow[]>`
        SELECT DISTINCT
          ats."classId" AS class_id,
          ats."sectionId" AS section_id
        FROM "AttendanceSession" ats
        WHERE ats."schoolId" = ${schoolId}
          AND ats."academicYearId" = ${academicYearId}
          AND ats."attendanceDate" = ${todayIso}::date
          AND EXISTS (
            SELECT 1 FROM "Attendance" a
            WHERE a."sessionId" = ats.id AND a."schoolId" = ${schoolId}
          )
          ${sessionScope}
      `,
      prisma.attendanceSession.count({
        where: {
          schoolId,
          academicYearId,
          attendanceDate: todayDate,
          locked: false,
          ...(teacherScope
            ? teacherScope.length
              ? {
                  OR: teacherScope.map((entry) => ({
                    classId: entry.classId,
                    sectionId: entry.sectionId,
                  })),
                }
              : { id: { in: [] } }
            : {}),
        },
      }),
    ]);

  const trend: DailyAttendancePoint[] = dailyRows.map((row) => {
    const total = Number(row.total_count ?? 0);
    const attended = Number(row.attended_count ?? 0);
    return {
      date: row.attendance_date,
      total,
      attended,
      percentage: total > 0 ? Math.round((attended / total) * 1000) / 10 : 0,
    };
  });

  const classStats: ClassAttendanceStat[] = todayClassRows.map((row) => {
    const totalStudents = Number(row.total_count ?? 0);
    const present = Number(row.attended_count ?? 0);
    return {
      classId: row.class_id,
      className: row.class_name,
      totalStudents,
      present,
      attendancePercentage:
        totalStudents > 0 ? Math.round((present / totalStudents) * 1000) / 10 : 0,
    };
  });

  const { topClasses, lowestClasses } = buildTopAndLowestClasses(classStats, 3);
  const markedKeys = new Set(
    markedSectionRows.map((row) => sectionKey(row.class_id, row.section_id)),
  );
  const unmarked = computeUnmarkedSections(
    activeSectionRows.map((row) => ({
      classId: row.class_id,
      className: row.class_name,
      sectionId: row.section_id,
      sectionName: row.section_name,
      studentCount: Number(row.student_count ?? 0),
    })),
    markedKeys,
    6,
  );

  return {
    trend,
    insights: {
      topClasses,
      lowestClasses,
      unmarkedSectionsCount: unmarked.count,
      unmarkedSections: unmarked.items,
      incompleteSessionsToday,
    },
  };
}

export async function getDashboardFeeTrend({
  schoolId,
  academicYearId,
  todayIso,
}: {
  schoolId: string;
  academicYearId: string;
  todayIso: string;
}): Promise<DailyCollectionPoint[]> {
  const startIso = shiftIsoDate(todayIso, -29);
  const rows = await prisma.$queryRaw<DailyCollectionRow[]>`
    SELECT
      to_char(p."paymentDate", 'YYYY-MM-DD') AS payment_date,
      COALESCE(SUM(p.amount), 0)::float8 AS total_amount,
      COUNT(p.id)::int AS payment_count
    FROM "FeePayment" p
    WHERE p."schoolId" = ${schoolId}
      AND p.status = 'SUCCESS'
      AND p."paymentDate" >= ${startIso}::date
      AND p."paymentDate" <= ${todayIso}::date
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
    GROUP BY p."paymentDate"
    ORDER BY p."paymentDate" ASC
  `;

  return rows.map((row) => ({
    date: row.payment_date,
    amount: Number(row.total_amount ?? 0),
    count: Number(row.payment_count ?? 0),
  }));
}

export async function getDashboardComplianceSummary({
  schoolId,
  academicYearId,
  todayIso,
}: {
  schoolId: string;
  academicYearId: string;
  todayIso: string;
}): Promise<DashboardComplianceSummary> {
  const todayDate = new Date(`${todayIso}T00:00:00.000Z`);
  const [rows, nextDeadline] = await Promise.all([
    prisma.$queryRaw<ComplianceAggregateRow[]>`
      SELECT
        COUNT(DISTINCT s.id)::int AS total_students,
        COUNT(DISTINCT s.id) FILTER (
          WHERE NULLIF(btrim(COALESCE(s."fullName", '')), '') IS NOT NULL
            AND (
              NULLIF(btrim(COALESCE(s."fatherName", '')), '') IS NOT NULL
              OR NULLIF(btrim(COALESCE(s."motherName", '')), '') IS NOT NULL
              OR NULLIF(btrim(COALESCE(s."guardianName", '')), '') IS NOT NULL
            )
            AND (
              ${contactValuePresentSql(Prisma.sql`s."fatherPhone"`, "Student", "fatherPhone")}
              OR ${contactValuePresentSql(Prisma.sql`s."motherPhone"`, "Student", "motherPhone")}
              OR ${contactValuePresentSql(Prisma.sql`s."guardianPhone"`, "Student", "guardianPhone")}
              OR ${contactValuePresentSql(Prisma.sql`s."fatherEmail"`, "Student", "fatherEmail")}
              OR ${contactValuePresentSql(Prisma.sql`s."motherEmail"`, "Student", "motherEmail")}
              OR ${contactValuePresentSql(Prisma.sql`s.email`, "Student", "email")}
            )
            AND ${contactValuePresentSql(Prisma.sql`s.address`, "Student", "address")}
            AND ${contactValuePresentSql(Prisma.sql`s.city`, "Student", "city")}
            AND ${contactValuePresentSql(Prisma.sql`s.state`, "Student", "state")}
            AND ${contactValuePresentSql(Prisma.sql`s.pincode`, "Student", "pincode")}
            AND s."joinedDate" IS NOT NULL
            AND NULLIF(btrim(COALESCE(s.nationality, '')), '') IS NOT NULL
        )::int AS udise_core_ready,
        COUNT(DISTINCT s.id) FILTER (
          WHERE NULLIF(btrim(COALESCE(s."apaarId", '')), '') IS NOT NULL
        )::int AS apaar_ready,
        COUNT(DISTINCT s.id) FILTER (
          WHERE NULLIF(btrim(COALESCE(s."penNo", '')), '') IS NOT NULL
        )::int AS pen_ready
      FROM "StudentEnrollment" se
      JOIN "Student" s ON s.id = se."studentId"
      WHERE se."schoolId" = ${schoolId}
        AND se."academicYearId" = ${academicYearId}
        AND se.active = true
        AND s.status = 'ACTIVE'
    `,
    prisma.complianceDeadline.findFirst({
      where: {
        schoolId,
        academicYearId,
        status: "UPCOMING",
        dueDate: { gte: todayDate },
      },
      orderBy: { dueDate: "asc" },
      select: { id: true, title: true, category: true, dueDate: true },
    }),
  ]);

  const row = rows[0];
  const totalStudents = Number(row?.total_students ?? 0);
  const udiseCoreReady = Number(row?.udise_core_ready ?? 0);
  const apaarReady = Number(row?.apaar_ready ?? 0);
  const penReady = Number(row?.pen_ready ?? 0);

  return {
    totalStudents,
    udiseCoreReady,
    apaarReady,
    penReady,
    readinessPercent:
      totalStudents > 0 ? Math.round((udiseCoreReady / totalStudents) * 100) : 0,
    nextDeadline: nextDeadline
      ? {
          id: nextDeadline.id,
          title: nextDeadline.title,
          category: nextDeadline.category,
          dueDate: nextDeadline.dueDate.toISOString().slice(0, 10),
        }
      : null,
  };
}
