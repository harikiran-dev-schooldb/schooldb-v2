import type { Prisma } from "@/generated/prisma/client";
import {
  findSupportQueriesListData,
  findSupportQueryDetail,
  upsertSupportTicketRead,
} from "./repository";

function statusWhere(status: string): Prisma.SupportTicketWhereInput {
  if (status === "OPEN") return { status: { in: ["OPEN", "REOPENED"] } };
  if (status === "ACTIVE") return { status: { in: ["ASSIGNED", "IN_PROGRESS"] } };
  if (status === "WAITING") return { status: "WAITING" };
  if (status === "RESOLVED") return { status: { in: ["RESOLVED", "CLOSED"] } };
  return {};
}

export async function getSupportQueriesPageData(params: {
  schoolId: string;
  userId: string;
  status: string;
  q: string;
  priority: string;
  source: string;
  unreadOnly: boolean;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.SupportTicketWhereInput = {
    schoolId: params.schoolId,
    ...statusWhere(params.status),
    ...(params.priority !== "ALL"
      ? {
          priority:
            params.priority as Prisma.EnumSupportTicketPriorityFilter["equals"],
        }
      : {}),
    ...(params.source !== "ALL" ? { source: params.source } : {}),
    ...(params.q
      ? {
          OR: [
            { ticketNo: { contains: params.q, mode: "insensitive" } },
            { subject: { contains: params.q, mode: "insensitive" } },
            { description: { contains: params.q, mode: "insensitive" } },
            { parentName: { contains: params.q, mode: "insensitive" } },
            { student: { is: { fullName: { contains: params.q, mode: "insensitive" } } } },
            { student: { is: { admissionNo: { contains: params.q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [rawTickets, totalBase, open, active, resolved, sources] =
    await findSupportQueriesListData({
      schoolId: params.schoolId,
      userId: params.userId,
      where,
      unreadOnly: params.unreadOnly,
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    });

  const unreadTickets = params.unreadOnly
    ? rawTickets.filter(
        (ticket) => !ticket.reads[0] || ticket.updatedAt > ticket.reads[0].readAt,
      )
    : [];
  const total = params.unreadOnly ? unreadTickets.length : totalBase;
  const tickets = params.unreadOnly
    ? unreadTickets.slice(
        (params.page - 1) * params.pageSize,
        params.page * params.pageSize,
      )
    : rawTickets;
  const totalPages = Math.max(1, Math.ceil(total / params.pageSize));

  return { tickets, total, totalPages, open, active, resolved, sources };
}

export async function getSupportQueryDetailPageData(params: {
  id: string;
  schoolId: string;
  userId: string;
}) {
  const ticket = await findSupportQueryDetail({
    id: params.id,
    schoolId: params.schoolId,
  });
  if (!ticket) return null;

  await upsertSupportTicketRead({
    schoolId: params.schoolId,
    ticketId: ticket.id,
    userId: params.userId,
  });

  return ticket;
}
