import { getFeeDashboardSummary } from "@/features/fees/services/fee-dashboard.service";
import { prisma } from "@/lib/prisma";

function todayIstIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Generates an accurate, database-derived Principal Daily Briefing.
 * Contains aggregated metrics only — no student PII in plaintext email bodies.
 */
export async function buildPrincipalDailyBriefing(
  schoolId: string,
  schoolSlug: string,
) {
  const now = new Date();
  const todayIso = todayIstIso(now);
  const today = new Date(`${todayIso}T00:00:00.000Z`);
  const nextWeek = new Date(today.getTime() + 7 * 86_400_000);

  const [school, academicYear] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
    prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true },
    }),
  ]);

  const [
    totalStudents,
    todayPresent,
    todayAbsent,
    todayTotalMarked,
    staffAbsent,
    staffTotal,
    feeSummary,
    pendingAdmissions,
    pendingStudentLeaves,
    pendingStaffLeaves,
    pendingUpi,
    upcomingExams,
    upcomingEvents,
    openSupportTickets,
  ] = await Promise.all([
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.attendance.count({
      where: { schoolId, status: "PRESENT", session: { attendanceDate: today } },
    }),
    prisma.attendance.count({
      where: { schoolId, status: "ABSENT", session: { attendanceDate: today } },
    }),
    prisma.attendance.count({
      where: { schoolId, session: { attendanceDate: today } },
    }),
    prisma.staffAttendance.count({
      where: { schoolId, date: today, status: { not: "PRESENT" }, teacher: { active: true } },
    }),
    prisma.teacher.count({ where: { schoolId, active: true } }),
    academicYear
      ? getFeeDashboardSummary(schoolId, academicYear.id, now).catch(() => null)
      : Promise.resolve(null),
    prisma.admissionApplication.count({
      where: { schoolId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
    prisma.leaveRequest.count({ where: { schoolId, status: "PENDING" } }),
    prisma.staffLeaveRequest.count({ where: { schoolId, status: "PENDING" } }),
    prisma.directUpiPaymentSubmission.count({
      where: { schoolId, status: "PENDING" },
    }),
    prisma.exam.count({
      where: {
        schoolId,
        active: true,
        startDate: { gte: today, lte: nextWeek },
      },
    }),
    prisma.schoolCalendarEvent.count({
      where: {
        schoolId,
        archived: false,
        startDate: { gte: today, lte: nextWeek },
      },
    }),
    prisma.supportTicket.count({
      where: {
        schoolId,
        status: { in: ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING", "REOPENED"] },
      },
    }),
  ]);

  const attendancePct =
    todayTotalMarked > 0
      ? Math.round((todayPresent / todayTotalMarked) * 1000) / 10
      : null;

  return {
    type: "PRINCIPAL_DAILY_BRIEFING" as const,
    schoolName: school?.name ?? "School",
    academicYear: academicYear?.name ?? null,
    asOfDate: todayIso,
    metrics: {
      totalStudents,
      attendancePercentage: attendancePct,
      presentStudents: todayPresent,
      absentStudents: todayAbsent,
      staffTotal,
      staffExceptions: staffAbsent,
      todayFeeCollection: feeSummary?.collection.today ?? 0,
      outstandingFees: feeSummary?.summary.outstanding ?? 0,
      pendingAdmissions,
      pendingApprovals: pendingStudentLeaves + pendingStaffLeaves + pendingUpi,
      upcomingExamsNext7Days: upcomingExams,
      upcomingEventsNext7Days: upcomingEvents,
      openSupportTickets,
    },
    deepLink: `/${schoolSlug}/dashboard`,
    privacyNote:
      "Aggregated executive metrics only. Detailed student and payment records require authenticated access in SchoolDB.",
  };
}

/**
 * Generates a personalised, guardian-authorised Parent Weekly Digest.
 * Strictly limited to active ParentStudentLink rows inside the same school.
 */
export async function buildParentWeeklyDigest(
  schoolId: string,
  schoolSlug: string,
  parentUserId: string,
) {
  const now = new Date();
  const todayIso = todayIstIso(now);
  const today = new Date(`${todayIso}T00:00:00.000Z`);
  const weekAgo = new Date(today.getTime() - 6 * 86_400_000);
  const nextWeek = new Date(today.getTime() + 7 * 86_400_000);

  const links = await prisma.parentStudentLink.findMany({
    where: {
      schoolId,
      parentUserId,
      active: true,
      student: { schoolId, status: "ACTIVE" },
    },
    select: {
      student: {
        select: {
          id: true,
          fullName: true,
          admissionNo: true,
          enrollments: {
            where: { active: true },
            take: 1,
            select: {
              id: true,
              classId: true,
              sectionId: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  const children = await Promise.all(
    links.map(async ({ student }) => {
      const enrollment = student.enrollments[0] ?? null;
      const [attendanceRows, pendingHomework, overdueInstallments, publishedResults] =
        await Promise.all([
          prisma.attendance.findMany({
            where: {
              schoolId,
              studentId: student.id,
              session: { attendanceDate: { gte: weekAgo, lte: today } },
            },
            select: { status: true },
          }),
          enrollment
            ? prisma.homework.count({
                where: {
                  schoolId,
                  active: true,
                  classId: enrollment.classId,
                  dueDate: { gte: today, lte: nextWeek },
                },
              })
            : 0,
          enrollment
            ? prisma.studentFeeInstallment.count({
                where: {
                  status: { in: ["PENDING", "PARTIAL"] },
                  dueDate: { lte: nextWeek },
                  studentFeeItem: {
                    studentFee: {
                      schoolId,
                      active: true,
                      studentEnrollmentId: enrollment.id,
                    },
                  },
                },
              })
            : 0,
          enrollment
            ? prisma.studentExamMark.count({
                where: {
                  schoolId,
                  studentEnrollmentId: enrollment.id,
                  updatedAt: { gte: weekAgo },
                },
              })
            : 0,
        ]);

      const present = attendanceRows.filter((r) => r.status === "PRESENT").length;
      const absent = attendanceRows.filter((r) => r.status === "ABSENT").length;

      return {
        studentId: student.id,
        studentName: student.fullName ?? `Student ${student.admissionNo}`,
        className: enrollment?.class.name ?? null,
        sectionName: enrollment?.section.name ?? null,
        attendanceLast7Days: {
          recorded: attendanceRows.length,
          present,
          absent,
        },
        homeworkDueNext7Days: pendingHomework,
        feeInstallmentsDueOrOverdue: overdueInstallments,
        recentExamUpdates: publishedResults,
      };
    }),
  );

  const upcomingEvents = await prisma.schoolCalendarEvent.count({
    where: { schoolId, archived: false, startDate: { gte: today, lte: nextWeek } },
  });

  return {
    type: "PARENT_WEEKLY_DIGEST" as const,
    periodEnding: todayIso,
    childCount: children.length,
    children,
    upcomingSchoolEvents: upcomingEvents,
    deepLink: `/${schoolSlug}/my`,
    privacyNote:
      "Detailed reports and fee receipts are accessible only after signing into SchoolDB.",
  };
}
