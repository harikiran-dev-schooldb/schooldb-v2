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

export async function unreadNotificationCount(schoolSlug: string) {
  const { membership, where } = await notificationContext(schoolSlug);
  return prisma.announcement.count({
    where: { ...where, reads: { none: { userId: membership.userId } } },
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
    countInboxAnnouncements(where),
    countInboxAnnouncements({ ...where, ...unreadWhere }),
    countInboxAnnouncements({ ...where, ...supportWhere }),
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

  const dayKey = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);

  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const key =
      item.sourceType === "SUPPORT_TICKET" && item.sourceId
        ? `ticket:${item.sourceId}`
        : item.category === "ATTENDANCE_SUMMARY" && !params.announcementId
          ? `attendance-day:${dayKey(item.publishedAt)}`
          : item.category === "HOMEWORK" && !params.announcementId
            ? `homework-day:${dayKey(item.publishedAt)}`
            : `announcement:${item.id}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const allGroupEntries = [...groups.entries()];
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
