import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { requireMembership, teacherClassScope } from "@/lib/auth";
import { isSelfServiceRole } from "@/lib/access-control";
import { listAccessibleStudents } from "@/lib/student-access";
import { workspacePage } from "@/lib/workspace-filter-policy";
import { notificationVisibility } from "./visibility";
import {
  countInboxAnnouncements,
  findActiveNotificationsAcademicYear,
  findActiveTeacherClassAssignments,
  findAnnouncementsPage,
  findInboxAnnouncementsPage,
} from "./repository";

export async function notificationContext(schoolSlug: string) {
  const membership = await requireMembership(schoolSlug);

  if (!isSelfServiceRole(membership.role)) {
    const audience: Prisma.AnnouncementWhereInput[] = [{ targetType: "SCHOOL" }];
    audience.push({ targetType: "MEMBERSHIP", targetId: membership.id });
    if (process.env.ADMISSION_STAFF_REMINDERS_ENABLED === "true" && hasModuleAccess(membership,"ADMISSIONS","VIEW") && isRouteAllowed(membership.school,"admissions")) audience.push({targetType:"ADMISSION_STAFF",targetId:membership.id});

    if (["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
      audience.push({ targetType: "ADMIN" });
    }

    if (membership.role === "TEACHER") {
      const ownTeacher = await prisma.teacher.findFirst({
        where: {
          schoolId: membership.schoolId,
          active: true,
          clerkId: membership.user.clerkUserId,
        },
        select: { id: true },
      });
      if (ownTeacher) audience.push({ targetType: "TEACHER", targetId: ownTeacher.id });
      const allocations = await teacherClassScope(membership.schoolId);
      const classIds = Array.from(
        new Set(allocations.map((allocation) => allocation.classId)),
      );
      const sectionIds = Array.from(
        new Set(allocations.map((allocation) => allocation.sectionId)),
      );
      const classScopes = classIds.length
        ? await prisma.class.findMany({
            where: { schoolId: membership.schoolId, id: { in: classIds } },
            select: {
              branchId: true,
              branch: { select: { syllabusId: true } },
            },
          })
        : [];
      const branchIds = Array.from(new Set(classScopes.map((item) => item.branchId)));
      const syllabusIds = Array.from(
        new Set(classScopes.map((item) => item.branch.syllabusId)),
      );
      if (syllabusIds.length > 0) {
        audience.push({ targetType: "SYLLABUS", targetId: { in: syllabusIds } });
      }
      if (branchIds.length > 0) {
        audience.push({ targetType: "BRANCH", targetId: { in: branchIds } });
      }
      if (classIds.length > 0) {
        audience.push({ targetType: "CLASS", targetId: { in: classIds } });
      }
      if (sectionIds.length > 0) {
        audience.push({ targetType: "SECTION", targetId: { in: sectionIds } });
      }
    }

    const now = new Date();
    return {
      membership,
      where: {
        schoolId: membership.schoolId,
        archived: false,
        publishedAt: { lte: now },
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          { OR: audience },
          { OR: [{ sourceType: null }, { sourceType: { not: "BIRTHDAY_SUMMARY" } }] },
          { NOT: { AND: [{ targetType: "STUDENT" }, { category: "ATTENDANCE" }] } },
        ],
      },
    };
  }

  const { students } = await listAccessibleStudents(schoolSlug);
  const visibility = notificationVisibility(membership.schoolId, students);
  return {
    membership,
    where: visibility,
  };
}

export function notificationGroupKey(
  item: {
    id: string;
    category: string;
    sourceType?: string | null;
    sourceId?: string | null;
    publishedAt: Date | string;
  },
  attendanceDateBySessionId?: Map<string, string>,
) {
  if (item.sourceType === "SUPPORT_TICKET" && item.sourceId) {
    return `ticket:${item.sourceId}`;
  }
  const day =
    item.category === "ATTENDANCE_SUMMARY" &&
    item.sourceId &&
    attendanceDateBySessionId?.get(item.sourceId)
      ? attendanceDateBySessionId.get(item.sourceId)!
      : new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
        }).format(typeof item.publishedAt === "string" ? new Date(item.publishedAt) : item.publishedAt);
  if (item.category === "ATTENDANCE_SUMMARY") return `attendance-day:${day}`;
  if (item.category === "HOMEWORK") return `homework-day:${day}`;
  return `announcement:${item.id}`;
}

export async function resolveAttendanceDates(
  schoolId: string,
  rows: Array<{ category: string; sourceType?: string | null; sourceId?: string | null }>,
) {
  const sessionIds = Array.from(
    new Set(
      rows
        .filter(
          (row) =>
            row.category === "ATTENDANCE_SUMMARY" &&
            row.sourceType === "ATTENDANCE_SESSION" &&
            Boolean(row.sourceId),
        )
        .map((row) => row.sourceId as string),
    ),
  );
  const map = new Map<string, string>();
  if (sessionIds.length === 0) return map;
  const sessions = await prisma.attendanceSession.findMany({
    where: { schoolId, id: { in: sessionIds } },
    select: { id: true, attendanceDate: true },
  });
  for (const session of sessions) {
    map.set(
      session.id,
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(session.attendanceDate),
    );
  }
  return map;
}

export async function countGroupedNotifications(
  where: Prisma.AnnouncementWhereInput,
  schoolId?: string,
) {
  const rows = await prisma.announcement.findMany({
    where,
    select: {
      id: true,
      schoolId: true,
      category: true,
      sourceType: true,
      sourceId: true,
      publishedAt: true,
    },
  });
  const effectiveSchoolId = schoolId ?? rows[0]?.schoolId;
  const dateMap = effectiveSchoolId
    ? await resolveAttendanceDates(effectiveSchoolId, rows)
    : undefined;
  return new Set(rows.map((row) => notificationGroupKey(row, dateMap))).size;
}

export async function unreadNotificationCount(schoolSlug: string) {
  const { membership, where } = await notificationContext(schoolSlug);
  if (isSelfServiceRole(membership.role)) {
    return prisma.announcement.count({
      where: { ...where, reads: { none: { userId: membership.userId } } },
    });
  }
  return countGroupedNotifications({
    ...where,
    reads: { none: { userId: membership.userId } },
  });
}

export async function getNotificationsManagementPageData(params: {
  schoolId: string;
  teacherId?: string;
  userId?: string;
  page: number;
  pageSize: number;
}) {
  const [academicYear, [announcements, totalCount], classAssignments] =
    await Promise.all([
      findActiveNotificationsAcademicYear(params.schoolId),
      findAnnouncementsPage({
        schoolId: params.schoolId,
        createdByUserId: params.teacherId ? params.userId : undefined,
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      params.teacherId
        ? findActiveTeacherClassAssignments(params.schoolId, params.teacherId)
        : Promise.resolve([]),
    ]);

  return {
    academicYearId: academicYear?.id ?? null,
    announcements,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / params.pageSize)),
    classAssignments,
  };
}

export async function getNotificationInboxPageData(params: {
  schoolSlug: string;
  unreadOnly: boolean;
  announcementId?: string;
  page?: string;
  pageSize?: number;
}) {
  const { membership, where } = await notificationContext(params.schoolSlug);
  const filtered: Prisma.AnnouncementWhereInput = {
    ...where,
    ...(params.unreadOnly
      ? { reads: { none: { userId: membership.userId } } }
      : {}),
    ...(params.announcementId ? { id: params.announcementId } : {}),
  };

  const total = await countInboxAnnouncements(filtered);
  const pagination = workspacePage(params.page, total, params.pageSize ?? 25);
  const items = await findInboxAnnouncementsPage({
    where: filtered,
    userId: membership.userId,
    skip: pagination.skip,
    take: pagination.take,
  });

  return { membership, total, pagination, items };
}

export async function getStaffNotificationInboxPageData(params: {
  schoolSlug: string;
  announcementId?: string;
  filter?: string;
  page: number;
  pageSize: number;
}) {
  const { findAnnouncementSource, findSupportTicketsByIds } = await import(
    "./repository"
  );
  const { membership, where } = await notificationContext(params.schoolSlug);
  const unreadOnly = params.filter === "unread" && !params.announcementId;
  const supportOnly = params.filter === "support" && !params.announcementId;
  const unreadWhere: Prisma.AnnouncementWhereInput = {
    reads: { none: { userId: membership.userId } },
  };
  const selected = params.announcementId
    ? await findAnnouncementSource({ ...where, id: params.announcementId })
    : null;
  const selectedTicket =
    selected?.sourceType === "SUPPORT_TICKET" ? selected.sourceId : null;
  const supportWhere: Prisma.AnnouncementWhereInput = {
    OR: [
      { sourceType: "SUPPORT_TICKET" },
      { category: "SUPPORT" },
      { dedupeKey: { startsWith: "SUPPORT_TICKET:" } },
    ],
  };

  const baseFiltered: Prisma.AnnouncementWhereInput = {
    ...where,
    ...(params.announcementId
      ? selectedTicket
        ? { sourceType: "SUPPORT_TICKET", sourceId: selectedTicket }
        : { id: params.announcementId }
      : {}),
    ...(unreadOnly ? unreadWhere : {}),
    ...(supportOnly ? supportWhere : {}),
  };

  const [regularItems, summaryItems, totalCount, unreadCount, supportCount, activeSectionCount] = await Promise.all([
    findInboxAnnouncementsPage({
      where: params.announcementId || supportOnly
        ? baseFiltered
        : { ...baseFiltered, category: { not: "ATTENDANCE_SUMMARY" } },
      userId: membership.userId,
      skip: 0,
      take: 100,
    }),
    params.announcementId || supportOnly
      ? Promise.resolve([])
      : findInboxAnnouncementsPage({
          where: { ...baseFiltered, category: "ATTENDANCE_SUMMARY" },
          userId: membership.userId,
          skip: 0,
          take: 250,
        }),
    countGroupedNotifications(where),
    countGroupedNotifications({ ...where, ...unreadWhere }),
    countGroupedNotifications({ ...where, ...supportWhere }),
    ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)
      ? prisma.section.count({
          where: {
            class: { schoolId: membership.schoolId, active: true },
            active: true,
          },
        })
      : Promise.resolve(0),
  ]);

  const items = [...regularItems, ...summaryItems].sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || b.id.localeCompare(a.id),
  );
  const attendanceDateBySessionId = await resolveAttendanceDates(membership.schoolId, items);

  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const key = params.announcementId
      ? item.sourceType === "SUPPORT_TICKET" && item.sourceId
        ? `ticket:${item.sourceId}`
        : `announcement:${item.id}`
      : notificationGroupKey(item, attendanceDateBySessionId);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const allGroupEntries = [...groups.entries()].sort(([keyA, entriesA], [keyB, entriesB]) => {
    const dateA = keyA.startsWith("attendance-day:") ? keyA.slice(15) : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(entriesA[0].publishedAt);
    const dateB = keyB.startsWith("attendance-day:") ? keyB.slice(15) : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(entriesB[0].publishedAt);
    return dateB.localeCompare(dateA) || entriesB[0].publishedAt.getTime() - entriesA[0].publishedAt.getTime();
  });
  const pagedGroupEntries = params.announcementId
    ? allGroupEntries
    : allGroupEntries.slice(
        (params.page - 1) * params.pageSize,
        params.page * params.pageSize,
      );
  const ticketIds = pagedGroupEntries
    .map(([key]) => key)
    .filter((key) => key.startsWith("ticket:"))
    .map((key) => key.slice(7));
  const tickets = await findSupportTicketsByIds({
    schoolId: membership.schoolId,
    ids: ticketIds,
  });

  return {
    membership,
    unreadOnly,
    supportOnly,
    items,
    totalCount,
    unreadCount,
    supportCount,
    activeSectionCount,
    allGroupEntries,
    pagedGroupEntries,
    ticketById: new Map(tickets.map((ticket) => [ticket.id, ticket])),
  };
}
