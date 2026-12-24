import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function findSupportQueriesListData(params: {
  schoolId: string;
  userId: string;
  where: Prisma.SupportTicketWhereInput;
  unreadOnly: boolean;
  skip: number;
  take: number;
}) {
  return Promise.all([
    prisma.supportTicket.findMany({
      where: params.where,
      orderBy: { createdAt: "desc" },
      ...(params.unreadOnly ? {} : { skip: params.skip, take: params.take }),
      select: {
        id: true,
        ticketNo: true,
        subject: true,
        type: true,
        priority: true,
        status: true,
        source: true,
        parentName: true,
        createdAt: true,
        updatedAt: true,
        student: { select: { admissionNo: true, fullName: true } },
        createdBy: { select: { firstName: true, lastName: true } },
        reads: {
          where: { userId: params.userId },
          select: { readAt: true },
          take: 1,
        },
      },
    }),
    prisma.supportTicket.count({ where: params.where }),
    prisma.supportTicket.count({
      where: { schoolId: params.schoolId, status: { in: ["OPEN", "REOPENED"] } },
    }),
    prisma.supportTicket.count({
      where: {
        schoolId: params.schoolId,
        status: { in: ["ASSIGNED", "IN_PROGRESS", "WAITING"] },
      },
    }),
    prisma.supportTicket.count({
      where: {
        schoolId: params.schoolId,
        status: { in: ["RESOLVED", "CLOSED"] },
      },
    }),
    prisma.supportTicket.findMany({
      where: { schoolId: params.schoolId },
      distinct: ["source"],
      select: { source: true },
      orderBy: { source: "asc" },
    }),
  ]);
}

export async function findSupportQueryDetail(params: {
  id: string;
  schoolId: string;
}) {
  return prisma.supportTicket.findFirst({
    where: { id: params.id, schoolId: params.schoolId },
    select: {
      id: true,
      ticketNo: true,
      subject: true,
      description: true,
      type: true,
      priority: true,
      status: true,
      source: true,
      parentName: true,
      parentPhone: true,
      complaintBy: true,
      createdAt: true,
      updatedAt: true,
      resolvedAt: true,
      student: {
        select: {
          admissionNo: true,
          fullName: true,
          enrollments: {
            where: { active: true, academicYear: { active: true } },
            take: 1,
            select: {
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
      },
      createdBy: { select: { firstName: true, lastName: true } },
      assignedTo: { select: { firstName: true, lastName: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          body: true,
          createdAt: true,
          isInternal: true,
          author: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              memberships: {
                where: { schoolId: params.schoolId, isActive: true },
                select: { role: true },
                take: 1,
              },
            },
          },
        },
      },
    },
  });
}

export async function upsertSupportTicketRead(params: {
  schoolId: string;
  ticketId: string;
  userId: string;
}) {
  return prisma.supportTicketRead.upsert({
    where: {
      ticketId_userId: {
        ticketId: params.ticketId,
        userId: params.userId,
      },
    },
    create: {
      schoolId: params.schoolId,
      ticketId: params.ticketId,
      userId: params.userId,
    },
    update: {
      readAt: new Date(),
    },
  });
}
