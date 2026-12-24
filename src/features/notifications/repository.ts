import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function findActiveNotificationsAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    select: { id: true },
    orderBy: { startDate: "desc" },
  });
}

export async function findAnnouncementsPage(params: {
  schoolId: string;
  createdByUserId?: string;
  skip: number;
  take: number;
}) {
  const where = {
    schoolId: params.schoolId,
    createdBy: params.createdByUserId ?? { not: "SYSTEM" },
  };
  return Promise.all([
    prisma.announcement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: params.skip,
      take: params.take,
      include: { _count: { select: { reads: true } } },
    }),
    prisma.announcement.count({ where }),
  ]);
}

export async function findActiveTeacherClassAssignments(
  schoolId: string,
  teacherId: string,
) {
  return prisma.classTeacherAssignment.findMany({
    where: {
      schoolId,
      teacherId,
      active: true,
      academicYear: { active: true },
    },
    select: {
      sectionId: true,
      class: { select: { name: true } },
      section: { select: { name: true } },
    },
    orderBy: [
      { class: { displayOrder: "asc" } },
      { section: { displayOrder: "asc" } },
    ],
  });
}

export async function countInboxAnnouncements(
  where: Prisma.AnnouncementWhereInput,
) {
  return prisma.announcement.count({ where });
}

export async function findInboxAnnouncementsPage(params: {
  where: Prisma.AnnouncementWhereInput;
  userId: string;
  skip: number;
  take: number;
}) {
  return prisma.announcement.findMany({
    where: params.where,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: params.take,
    skip: params.skip,
    include: { reads: { where: { userId: params.userId }, select: { id: true } } },
  });
}

export async function findAnnouncementSource(
  where: Prisma.AnnouncementWhereInput,
) {
  return prisma.announcement.findFirst({
    where,
    select: { sourceType: true, sourceId: true },
  });
}

export async function findSupportTicketsByIds(params: {
  schoolId: string;
  ids: string[];
}) {
  if (params.ids.length === 0) return [];
  return prisma.supportTicket.findMany({
    where: { schoolId: params.schoolId, id: { in: params.ids } },
    select: { id: true, ticketNo: true, subject: true },
  });
}
