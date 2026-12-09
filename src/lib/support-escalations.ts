import { prisma } from "@/lib/prisma";
import { parseSupportAutomation } from "@/lib/support-automation";
import { isRouteAllowed } from "@/lib/route-access";
import { RESPONSE_HOURS, RESOLUTION_HOURS } from "@/lib/support-sla";
import { sendSupportPush, supportAdminUserIds } from "@/lib/support-push";
import type { SupportTicketPriority } from "@/generated/prisma/enums";

export async function sendOverdueSupportEscalations(now = new Date()) {
  let dispatched = 0;
  const priorities = ["URGENT", "HIGH", "NORMAL", "LOW"] as const satisfies readonly SupportTicketPriority[];
  for (const kind of ["response", "resolution"] as const) {
    const marker = kind === "response" ? "responseEscalatedAt" : "resolutionEscalatedAt";
    const hours = kind === "response" ? RESPONSE_HOURS : RESOLUTION_HOURS;
    const criteria = {
      status: { notIn: ["RESOLVED", "CLOSED"] as ("RESOLVED" | "CLOSED")[] },
      [marker]: null,
      ...(kind === "response" ? { messages: { none: { isInternal: false } } } : {}),
      OR: priorities.map(priority => ({ priority, createdAt: { lt: new Date(now.getTime() - hours[priority] * 3_600_000) } })),
    };
    const due = await prisma.supportTicket.findMany({
      where: criteria, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 25,
      select: { id: true, ticketNo: true, schoolId: true, priority: true, createdAt:true,
        school: { select: { routeAccessRestricted: true, allowedRoutes: true, moduleAccessRestricted: true, supportAutomation:true } } },
    });
    for (const ticket of due) {
      if (!isRouteAllowed(ticket.school, "queries")) continue;
      const config=parseSupportAutomation(ticket.school.supportAutomation);
      if(!config.escalationEnabled||ticket.createdAt.getTime()+(hours[ticket.priority]+config.escalationGraceHours)*3600000>=now.getTime())continue;
      const recipients = await supportAdminUserIds(ticket.schoolId);
      if (!recipients.length) continue;
      const claimed = await prisma.supportTicket.updateMany({
        where: { ...criteria, id: ticket.id, schoolId: ticket.schoolId },
        data: { [marker]: now },
      });
      if (!claimed.count) continue;
      try {
        await sendSupportPush({ schoolId: ticket.schoolId, userIds: recipients, ticketId: ticket.id,
          ticketNo: ticket.ticketNo, title: "Overdue support ticket · " + ticket.ticketNo,
          body: kind === "response" ? "First response deadline missed. Open the ticket to review." : "Resolution deadline missed. Open the ticket to review.",
          priority: ticket.priority, eventKey: "SLA_OVERDUE:" + kind });
        dispatched++;
      } catch (error) {
        await prisma.supportTicket.updateMany({ where: { id: ticket.id, schoolId: ticket.schoolId, [marker]: now }, data: { [marker]: null } });
        console.error("Support escalation dispatch failed", error);
      }
    }
  }
  return { escalationsDispatched: dispatched };
}
