import { ApiError } from "@/lib/errors";
import { requireTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SupportTicketStatus } from "@/generated/prisma/enums";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess } from "@/lib/staff-permissions";

export async function supportActor() {
  const membership = await requireTenant();
  if (!hasModuleAccess(membership, "SUPPORT", "VIEW")) throw new ApiError(403, "Support access required.");
  if(!isRouteAllowed(membership.school,"queries"))throw new ApiError(403,"Support is not enabled for this school.");
  return {
    schoolId: membership.schoolId,
    userId: membership.userId,
    role: membership.role,
    isAdmin:
      ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role) ||
      hasModuleAccess(membership, "SUPPORT", "MANAGE"),
  };
}

export function ticketVisibility(actor: Awaited<ReturnType<typeof supportActor>>) {
  return actor.isAdmin
    ? { schoolId: actor.schoolId }
    : { schoolId: actor.schoolId, OR: [{ createdById: actor.userId }, { assignedToId: actor.userId }] };
}

export async function visibleTicket(id: string, actor: Awaited<ReturnType<typeof supportActor>>) {
  const ticket = await prisma.supportTicket.findFirst({
    where: { id, ...ticketVisibility(actor) },
    include: {
      student: {
        select: {
          id: true,
          admissionNo: true,
          fullName: true,
          enrollments: {
            where: { active: true, academicYear: { active: true } },
            take: 1,
            select: {
              class: {
                select: {
                  name: true,
                  branch: {
                    select: {
                      name: true,
                      syllabus: { select: { name: true } },
                    },
                  },
                },
              },
              section: { select: { name: true } },
            },
          },
        },
      },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      assignedTo: { select: { id: true, firstName: true, lastName: true } },
      duplicateOf: { select: { id: true, ticketNo: true, subject: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, firstName: true, lastName: true } } },
      },
      activities: {
        orderBy: { createdAt: "asc" },
        include: { actor: { select: { id: true, firstName: true, lastName: true } } },
      },
      attachments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
        },
      },
    },
  });
  if (!ticket) throw new ApiError(404, "Ticket not found");
  return ticket;
}


const SUPPORT_STATUS_TRANSITIONS: Record<SupportTicketStatus, readonly SupportTicketStatus[]> = {
  OPEN: ["ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"],
  ASSIGNED: ["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["ASSIGNED", "WAITING", "RESOLVED", "CLOSED"],
  WAITING: ["ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"],
  RESOLVED: ["REOPENED", "CLOSED"],
  CLOSED: ["REOPENED"],
  REOPENED: ["ASSIGNED", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"],
};

export function assertSupportStatusTransition(
  current: SupportTicketStatus,
  next: SupportTicketStatus,
) {
  if (current === next) return;
  if (!SUPPORT_STATUS_TRANSITIONS[current].includes(next)) {
    throw new ApiError(400, `Cannot change ticket status from ${current} to ${next}.`);
  }
}
