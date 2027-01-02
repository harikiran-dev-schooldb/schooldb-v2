import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AUDIT_STAFF_ROLES } from "@/lib/audit-filters";
import { SENSITIVE_AUDIT_ACTIONS } from "@/lib/audit-review";

export async function findAuditLogsPageData(params: {
  schoolId: string;
  where: Prisma.AuditLogWhereInput;
  skip: number;
  take: number;
  today: Date;
  month: Date;
  actorId?: string;
}) {
  const schoolScope = { schoolId: params.schoolId };
  return Promise.all([
    prisma.auditLog.findMany({
      where: params.where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        actorUserId: true,
        metadata: true,
        actorName: true,
        actorRole: true,
        actorDesignation: true,
        approvalRef: true,
        outcome: true,
        correlationId: true,
        module: true,
        action: true,
        entityType: true,
        entityId: true,
        summary: true,
        createdAt: true,
      },
    }),
    prisma.auditLog.count({ where: params.where }),
    prisma.auditLog.count({ where: params.where }),
    prisma.auditLog.count({
      where: { AND: [params.where, { createdAt: { gte: params.today } }] },
    }),
    prisma.auditLog.groupBy({
      by: ["actorUserId"],
      where: { AND: [params.where, { actorUserId: { not: null } }] },
      _count: { _all: true },
    }),
    prisma.auditLog.count({
      where: { AND: [params.where, { createdAt: { gte: params.month } }] },
    }),
    prisma.auditLog.count({
      where: {
        AND: [
          params.where,
          {
            createdAt: { gte: params.today },
            action: { in: [...SENSITIVE_AUDIT_ACTIONS] },
          },
        ],
      },
    }),
    prisma.membership.findMany({
      where: { ...schoolScope, role: { in: [...AUDIT_STAFF_ROLES] } },
      select: {
        userId: true,
        user: { select: { firstName: true, lastName: true } },
        role: true,
        designation: true,
      },
      orderBy: { userId: "asc" },
    }),
    params.actorId
      ? prisma.auditLog.findFirst({
          where: {
            ...schoolScope,
            actorUserId: params.actorId,
            action: "SESSION_OBSERVED",
          },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        })
      : Promise.resolve(null),
  ]);
}
