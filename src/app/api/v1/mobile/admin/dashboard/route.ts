import { Prisma } from "@/generated/prisma/client";
import { attendanceService } from "@/features/attendance/services/attendance.service";
import { getFeeDashboardSummary } from "@/features/fees/services/fee-dashboard.service";
import { getAnalyticsSettings } from "@/features/reports/analytics-settings";
import { requireRole } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

function schoolDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
}

export async function GET() {
  return apiHandler(async () => {
    const membership = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "RECEPTIONIST",
    ]);
    const schoolId = membership.schoolId;
    const now = new Date();
    const canReadStudents = hasModuleAccess(membership, "STUDENTS", "VIEW");
    const canReadStaff = hasModuleAccess(membership, "STAFF", "VIEW");
    const canReadAttendance = hasModuleAccess(membership, "ATTENDANCE", "VIEW");
    const canReadFees = hasModuleAccess(membership, "FEES", "VIEW");
    const canReadAdmissions = hasModuleAccess(membership, "ADMISSIONS", "VIEW");
    const canReadLeave = hasModuleAccess(membership, "CALENDAR", "VIEW");
    const canReadSupport = hasModuleAccess(membership, "SUPPORT", "VIEW");
    const canManageSupport = hasModuleAccess(membership, "SUPPORT", "MANAGE");
    const canReadCommunication = hasModuleAccess(membership, "COMMUNICATION", "VIEW");
    const canReadCalendar = hasModuleAccess(membership, "CALENDAR", "VIEW");
    const supportScope = canManageSupport
      ? {}
      : { OR: [{ createdById: membership.userId }, { assignedToId: membership.userId }] };
    const activeYear = await prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true },
    });

    const schoolMetrics = Promise.allSettled([
      activeYear && canReadAttendance
        ? getAnalyticsSettings(schoolId).then(async (settings) => {
            const position = await attendanceService.dashboard(schoolId, {
              threshold: settings.lowAttendanceThreshold,
              lateCountsAsPresent: settings.lateCountsAsPresent,
            });
            return {
              ...position.summary,
              target: settings.attendanceTarget,
              lowAttendanceCount: position.alerts.lowAttendanceCount,
              threshold: position.alerts.threshold,
              countingRule: position.alerts.countingRule,
              topClasses: position.topClasses,
            };
          })
        : null,
      activeYear && canReadFees
        ? getFeeDashboardSummary(schoolId, activeYear.id).then(({ collection, summary }) => ({
            today: collection.today,
            thisMonth: collection.thisMonth,
            thisMonthPaymentCount: collection.thisMonthPaymentCount,
            outstanding: summary.outstanding,
            collectionEfficiency: summary.collectionEfficiency,
          }))
        : null,
      canReadAdmissions
        ? prisma.admissionApplication.count({ where: { schoolId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } })
        : null,
    ] as const);

    const supportScopeSql = canManageSupport
      ? Prisma.empty
      : Prisma.sql`AND ("createdById" = ${membership.userId} OR "assignedToId" = ${membership.userId})`;

    const [students, teachers, classes, attendanceSessionsToday, pendingLeaveRequests,
      supportCounts, recentTickets,
      announcements, unreadAnnouncements, upcomingEvents, unmarkedAttendanceToday] = await Promise.all([
      canReadStudents
        ? prisma.student.count({ where: { schoolId, status: "ACTIVE" } })
        : Promise.resolve(0),
      canReadStaff
        ? prisma.teacher.count({ where: { schoolId, active: true } })
        : Promise.resolve(0),
      prisma.class.count({ where: { schoolId, active: true } }),
      activeYear && canReadAttendance
        ? prisma.attendanceSession.count({
            where: { schoolId, academicYearId: activeYear.id, attendanceDate: schoolDate() },
          })
        : Promise.resolve(0),
      canReadLeave
        ? prisma.leaveRequest.count({ where: { schoolId, status: "PENDING" } })
        : Promise.resolve(0),
      canReadSupport
        ? prisma.$queryRaw<Array<{ open_count: number; in_progress_count: number; urgent_count: number; parent_queries_count: number }>>`
            SELECT
              COUNT(*) FILTER (WHERE status IN ('OPEN', 'REOPENED'))::int AS open_count,
              COUNT(*) FILTER (WHERE status IN ('ASSIGNED', 'IN_PROGRESS', 'WAITING'))::int AS in_progress_count,
              COUNT(*) FILTER (WHERE priority = 'URGENT' AND status IN ('OPEN', 'REOPENED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING'))::int AS urgent_count,
              COUNT(*) FILTER (WHERE source = 'PARENT_QR' AND status IN ('OPEN', 'REOPENED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING'))::int AS parent_queries_count
            FROM "SupportTicket"
            WHERE "schoolId" = ${schoolId}
              ${supportScopeSql}
          `.then((rows) => rows[0])
        : Promise.resolve(undefined),
      canReadSupport ? prisma.supportTicket.findMany({
        where: { schoolId, ...supportScope },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          ticketNo: true,
          subject: true,
          status: true,
          priority: true,
          source: true,
          createdAt: true,
        },
      }) : Promise.resolve([]),
      canReadCommunication ? prisma.announcement.findMany({
        where: {
          schoolId,
          archived: false,
          targetType: { not: "ADMISSION_STAFF" },
          publishedAt: { lte: now },
          AND: [
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
            { OR: [{ sourceType: null }, { sourceType: { not: "BIRTHDAY_SUMMARY" } }] },
          ],
        },
        orderBy: [{ priority: "desc" }, { publishedAt: "desc" }],
        take: 4,
        select: {
          id: true,
          title: true,
          body: true,
          category: true,
          priority: true,
          targetLabel: true,
          publishedAt: true,
          reads: { where: { userId: membership.userId }, select: { id: true } },
        },
      }) : Promise.resolve([]),
      canReadCommunication ? prisma.announcement.count({
        where: {
          schoolId,
          archived: false,
          targetType: { not: "ADMISSION_STAFF" },
          publishedAt: { lte: now },
          AND: [
            { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
            { OR: [{ sourceType: null }, { sourceType: { not: "BIRTHDAY_SUMMARY" } }] },
          ],
          reads: { none: { userId: membership.userId } },
        },
      }) : Promise.resolve(0),
      canReadCalendar ? prisma.schoolCalendarEvent.findMany({
        where: { schoolId, archived: false, endDate: { gte: schoolDate() } },
        orderBy: [{ startDate: "asc" }, { title: "asc" }],
        take: 4,
        select: {
          id: true,
          title: true,
          category: true,
          startDate: true,
          endDate: true,
          targetLabel: true,
        },
      }) : Promise.resolve([]),
      activeYear && canReadAttendance
        ? prisma.attendanceSession.count({ where: {
            schoolId, academicYearId: activeYear.id, attendanceDate: schoolDate(),
            locked: false, records: { none: {} },
          } })
        : 0,
    ]);

    const [attendance, collections, admissions] = await schoolMetrics;
    return ApiResponse.success({
      attendance: attendance.status === "fulfilled" ? attendance.value : null,
      collections: collections.status === "fulfilled" ? collections.value : null,
      pendingAdmissions: admissions.status === "fulfilled" ? admissions.value : null,
      dataAsOf: now.toISOString(),
      academicYearName: activeYear?.name ?? null,
      students,
      teachers,
      classes,
      attendanceSessionsToday,
      unmarkedAttendanceToday,
      pendingLeaveRequests,
      openTickets: Number(supportCounts?.open_count ?? 0),
      inProgressTickets: Number(supportCounts?.in_progress_count ?? 0),
      urgentTickets: Number(supportCounts?.urgent_count ?? 0),
      parentQueries: Number(supportCounts?.parent_queries_count ?? 0),
      recentTickets,
      unreadAnnouncements,
      announcements: announcements.map(({ reads, ...announcement }) => ({
        ...announcement,
        read: reads.length > 0,
      })),
      upcomingEvents,
    });
  });
}
