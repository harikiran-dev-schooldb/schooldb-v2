import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { attendanceMonthBounds } from "./student-attendance-month";

type Mode = "ONCE_DAILY" | "MORNING_AFTERNOON" | "EVERY_PERIOD";

// Aggregate in Postgres, without loading student, teacher, subject or
// session objects for every day of the academic year.
export async function studentAttendanceSummary(schoolId: string, studentId: string, academicYearId: string, mode: Mode) {
  const modeFilter = mode === "MORNING_AFTERNOON"
    ? Prisma.sql`AND s."sessionType"::text IN ('MORNING', 'AFTERNOON')`
    : mode === "EVERY_PERIOD"
      ? Prisma.sql`AND s."sessionType"::text = 'PERIOD' AND s."periodId" IS NOT NULL`
      : Prisma.empty;
  const opportunity = mode === "ONCE_DAILY"
    ? Prisma.sql`s."attendanceDate"::text`
    : mode === "MORNING_AFTERNOON"
      ? Prisma.sql`s."attendanceDate"::text || ':' || s."sessionType"::text`
      : Prisma.sql`s."attendanceDate"::text || ':PERIOD:' || s."periodId"`;
  const rows = await prisma.$queryRaw<Array<{ total: bigint; present: bigint; absent: bigint; late: bigint; leave: bigint }>>(Prisma.sql`
    WITH ranked AS (
      SELECT a.status::text AS status,
        ROW_NUMBER() OVER (PARTITION BY ${opportunity} ORDER BY s."createdAt" DESC, a."createdAt" DESC, a.id DESC) AS rn
      FROM "Attendance" a
      JOIN "AttendanceSession" s ON s.id = a."sessionId" AND s."schoolId" = a."schoolId"
      WHERE a."schoolId" = ${schoolId} AND a."studentId" = ${studentId}
        AND s."academicYearId" = ${academicYearId}
        ${modeFilter}
    )
    SELECT COUNT(*) AS total,
      COUNT(*) FILTER (WHERE status = 'PRESENT') AS present,
      COUNT(*) FILTER (WHERE status = 'ABSENT') AS absent,
      COUNT(*) FILTER (WHERE status = 'LATE') AS late,
      COUNT(*) FILTER (WHERE status = 'LEAVE') AS leave
    FROM ranked WHERE rn = 1
  `);
  const row = rows[0];
  const total = Number(row?.total ?? 0);
  const present = Number(row?.present ?? 0);
  const absent = Number(row?.absent ?? 0);
  const late = Number(row?.late ?? 0);
  const leave = Number(row?.leave ?? 0);
  return { summary: { total, present, absent, late, leave, attendancePercentage: total ? Number(((present + late) * 100 / total).toFixed(2)) : 0 } };
}

export async function studentAttendanceMonth(schoolId: string, studentId: string, academicYearId: string, month: string) {
  const { from, to } = attendanceMonthBounds(month);
  const records = await prisma.attendance.findMany({
    where: { schoolId, studentId, session: { schoolId, academicYearId, attendanceDate: { gte: from, lt: to } } },
    select: { id: true, status: true, remarks: true, session: { select: { attendanceDate: true, sessionType: true, subject: { select: { name: true } } } } },
    orderBy: [{ session: { attendanceDate: "desc" } }, { session: { createdAt: "desc" } }, { id: "desc" }],
  });
  return records.map(record => ({
    id: record.id, date: record.session.attendanceDate.toISOString().slice(0, 10),
    session: record.session.sessionType ?? "DAILY", subject: record.session.subject?.name ?? null,
    status: record.status, remarks: record.remarks,
  }));
}
