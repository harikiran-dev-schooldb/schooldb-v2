import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type ClassSectionScope = {
  academicYearId: string;
  classId: string;
  sectionId: string;
};

type SummaryFilters = {
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  isRte?: boolean;
};

type SummaryAccess = {
  attendance: boolean;
  fees: boolean;
  classSections?: ClassSectionScope[];
};

type ClassEnrollmentRow = {
  class_id: string;
  class_name: string;
  branch_name: string;
  syllabus_name: string;
  display_order: number;
  students: number;
  male: number;
  female: number;
  other: number;
};

type ClassAttendanceRow = {
  class_id: string;
  marked: number;
  present: number;
};

type ClassFeeRow = {
  class_id: string;
  paid: number;
  outstanding: number;
};

function scopeConditions(
  alias: string,
  teacherScopes: ClassSectionScope[] | undefined,
) {
  if (!teacherScopes) return Prisma.empty;
  if (!teacherScopes.length) return Prisma.sql`AND FALSE`;
  const pairs = teacherScopes.map(
    (item) =>
      Prisma.sql`(${Prisma.raw(alias)}."classId" = ${item.classId} AND ${Prisma.raw(alias)}."sectionId" = ${item.sectionId})`,
  );
  return Prisma.sql`AND (${Prisma.join(pairs, " OR ")})`;
}

export async function studentDirectorySummary(
  schoolId: string,
  filters: SummaryFilters,
  access: SummaryAccess,
) {
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    select: { id: true, name: true },
  });

  if (!academicYear) {
    return {
      academicYearName: null,
      activeStudents: 0,
      genderCounts: { male: 0, female: 0, other: 0 },
      attendance: null,
      fees: null,
      classes: [],
    };
  }

  const teacherScopes = access.classSections
    ? access.classSections.filter((item) => item.academicYearId === academicYear.id)
    : undefined;

  const classFilterSql = filters.classId
    ? Prisma.sql`AND c.id = ${filters.classId}`
    : filters.branchId
      ? Prisma.sql`AND c."branchId" = ${filters.branchId}`
      : filters.syllabusId
        ? Prisma.sql`AND b."syllabusId" = ${filters.syllabusId}`
        : Prisma.empty;
  const sectionFilterSql = (alias: string) =>
    filters.sectionId
      ? Prisma.sql`AND ${Prisma.raw(alias)}."sectionId" = ${filters.sectionId}`
      : Prisma.empty;
  const genderFilterSql = filters.gender
    ? Prisma.sql`AND s.gender::text = ${filters.gender}`
    : Prisma.empty;
  const rteFilterSql = filters.isRte !== undefined
    ? Prisma.sql`AND s."isRte" = ${filters.isRte}`
    : Prisma.empty;

  const indiaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const today = new Date(`${indiaDate}T00:00:00.000Z`);

  const [enrollmentRows, attendanceRows, feeRows] = await Promise.all([
    prisma.$queryRaw<ClassEnrollmentRow[]>`
      SELECT
        se."classId" AS class_id,
        c.name AS class_name,
        b.name AS branch_name,
        sy.name AS syllabus_name,
        c."displayOrder"::int AS display_order,
        COUNT(*)::int AS students,
        COUNT(*) FILTER (WHERE s.gender = 'MALE')::int AS male,
        COUNT(*) FILTER (WHERE s.gender = 'FEMALE')::int AS female,
        COUNT(*) FILTER (WHERE s.gender = 'OTHER')::int AS other
      FROM "StudentEnrollment" se
      JOIN "Student" s ON s.id = se."studentId" AND s."schoolId" = se."schoolId"
      JOIN "Class" c ON c.id = se."classId" AND c."schoolId" = se."schoolId"
      JOIN "AcademicBranch" b ON b.id = c."branchId"
      JOIN "Syllabus" sy ON sy.id = b."syllabusId"
      WHERE se."schoolId" = ${schoolId}
        AND se."academicYearId" = ${academicYear.id}
        AND se.active = true
        AND s.status = 'ACTIVE'
        ${sectionFilterSql("se")}
        ${classFilterSql}
        ${genderFilterSql}
        ${rteFilterSql}
        ${scopeConditions("se", teacherScopes)}
      GROUP BY se."classId", c.name, b.name, sy.name, c."displayOrder"
      ORDER BY c."displayOrder" ASC, c.name ASC
    `,
    access.attendance
      ? prisma.$queryRaw<ClassAttendanceRow[]>`
          SELECT
            sess."classId" AS class_id,
            COUNT(*)::int AS marked,
            COUNT(*) FILTER (WHERE a.status IN ('PRESENT', 'LATE'))::int AS present
          FROM "Attendance" a
          JOIN "AttendanceSession" sess ON sess.id = a."sessionId" AND sess."schoolId" = a."schoolId"
          JOIN "Student" s ON s.id = a."studentId" AND s."schoolId" = a."schoolId"
          JOIN "Class" c ON c.id = sess."classId" AND c."schoolId" = sess."schoolId"
          JOIN "AcademicBranch" b ON b.id = c."branchId"
          WHERE a."schoolId" = ${schoolId}
            AND sess."academicYearId" = ${academicYear.id}
            AND sess."attendanceDate" = ${today}::date
            AND s.status = 'ACTIVE'
            ${sectionFilterSql("sess")}
            ${classFilterSql}
            ${genderFilterSql}
            ${rteFilterSql}
            ${scopeConditions("sess", teacherScopes)}
          GROUP BY sess."classId"
        `
      : Promise.resolve<ClassAttendanceRow[]>([]),
    access.fees
      ? prisma.$queryRaw<ClassFeeRow[]>`
          SELECT
            se."classId" AS class_id,
            COALESCE(SUM(sfi."paidAmount"), 0)::float8 AS paid,
            COALESCE(SUM(GREATEST(0, sfi."payableAmount" - sfi."paidAmount")), 0)::float8 AS outstanding
          FROM "StudentFeeInstallment" sfi
          JOIN "StudentFeeItem" sfitem ON sfitem.id = sfi."studentFeeItemId"
          JOIN "StudentFee" sf ON sf.id = sfitem."studentFeeId"
          JOIN "FeePlan" fp ON fp.id = sf."feePlanId"
          JOIN "StudentEnrollment" se ON se.id = sf."studentEnrollmentId" AND se."schoolId" = sf."schoolId"
          JOIN "Student" s ON s.id = se."studentId" AND s."schoolId" = se."schoolId"
          JOIN "Class" c ON c.id = se."classId" AND c."schoolId" = se."schoolId"
          JOIN "AcademicBranch" b ON b.id = c."branchId"
          WHERE sf."schoolId" = ${schoolId}
            AND sf.active = true
            AND fp."academicYearId" = ${academicYear.id}
            AND se."academicYearId" = ${academicYear.id}
            AND se.active = true
            AND s.status = 'ACTIVE'
            ${sectionFilterSql("se")}
            ${classFilterSql}
            ${genderFilterSql}
            ${rteFilterSql}
            ${scopeConditions("se", teacherScopes)}
          GROUP BY se."classId"
        `
      : Promise.resolve<ClassFeeRow[]>([]),
  ]);

  const attByClass = new Map(attendanceRows.map((row) => [row.class_id, row]));
  const feeByClass = new Map(feeRows.map((row) => [row.class_id, row]));

  let activeStudents = 0;
  const genderCounts = { male: 0, female: 0, other: 0 };
  let totalPresent = 0;
  let totalMarked = 0;
  let totalPaid = 0;
  let totalOutstanding = 0;

  const classes = enrollmentRows.map((row) => {
    const att = attByClass.get(row.class_id);
    const fee = feeByClass.get(row.class_id);
    const attendancePresent = Number(att?.present ?? 0);
    const attendanceMarked = Number(att?.marked ?? 0);
    const feesPaid = Number(fee?.paid ?? 0);
    const feesOutstanding = Number(fee?.outstanding ?? 0);

    activeStudents += Number(row.students);
    genderCounts.male += Number(row.male);
    genderCounts.female += Number(row.female);
    genderCounts.other += Number(row.other);
    totalPresent += attendancePresent;
    totalMarked += attendanceMarked;
    totalPaid += feesPaid;
    totalOutstanding += feesOutstanding;

    return {
      classId: row.class_id,
      className: row.class_name,
      branchName: row.branch_name,
      syllabusName: row.syllabus_name,
      displayOrder: Number(row.display_order),
      students: Number(row.students),
      attendancePresent,
      attendanceMarked,
      attendancePercentage: attendanceMarked
        ? Math.round((attendancePresent / attendanceMarked) * 100)
        : null,
      feesPaid,
      feesOutstanding,
    };
  });

  return {
    academicYearName: academicYear.name,
    activeStudents,
    genderCounts,
    attendance: access.attendance
      ? {
          present: totalPresent,
          marked: totalMarked,
          percentage: totalMarked
            ? Math.round((totalPresent / totalMarked) * 100)
            : 0,
        }
      : null,
    fees: access.fees ? { paid: totalPaid, outstanding: totalOutstanding } : null,
    classes,
  };
}
