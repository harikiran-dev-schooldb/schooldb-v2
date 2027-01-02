import type { Prisma } from "@/generated/prisma/client";
import { AUDIT_ACTIONS, AUDIT_MODULES } from "@/lib/audit";
import { auditDateBoundary, SENSITIVE_AUDIT_ACTIONS } from "@/lib/audit-review";

export const AUDIT_STAFF_ROLES = ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ACCOUNTANT", "RECEPTIONIST"] as const;
export const AUDIT_ACTOR_ROLES = [...AUDIT_STAFF_ROLES, "PARENT", "STUDENT", "SYSTEM"] as const;
export type AuditFilters = { q?: string; actor?: string; actorId?: string; role?: string; module?: string; action?: string; from?: string; to?: string; sensitive?: string; page?: string; designation?: string; outcome?: string; correlationId?: string };
export function auditWhere(schoolId: string, filters: AuditFilters): Prisma.AuditLogWhereInput {
  const q = filters.q?.trim().slice(0, 200);
  const actor = filters.actor?.trim().slice(0, 200);
  const from = auditDateBoundary(filters.from);
  const to = auditDateBoundary(filters.to, true);
  const selectedModule = AUDIT_MODULES.find(value => value === filters.module);
  const action = AUDIT_ACTIONS.find(value => value === filters.action);
  const role = AUDIT_ACTOR_ROLES.find(value => value === filters.role);
  return {
    schoolId,
    ...(filters.designation ? { actorDesignation: { contains: filters.designation.slice(0, 128), mode: "insensitive" as const } } : {}),
    ...(filters.correlationId ? { correlationId: filters.correlationId.slice(0, 128) } : {}),
    ...(["SUCCESS", "DENIED", "UNCERTAIN"].includes(filters.outcome ?? "") ? { outcome: filters.outcome } : {}),
    ...(selectedModule ? { module: selectedModule } : {}),
    ...(role ? { actorRole: role } : {}),
    ...(filters.actorId ? { actorUserId: filters.actorId.slice(0, 128) } : {}),
    ...(actor ? { actorName: { contains: actor, mode: "insensitive" } } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    AND: [
      ...(action ? [{ action }] : []),
      ...(filters.sensitive === "1" ? [{ action: { in: [...SENSITIVE_AUDIT_ACTIONS] } }] : []),
    ],
    ...(q ? { OR: [
      { summary: { contains: q, mode: "insensitive" } },
      { entityType: { contains: q, mode: "insensitive" } },
      { entityId: { contains: q, mode: "insensitive" } },
    ] } : {}),
  };
}

export function auditQuery(filters: AuditFilters, page?: number) {
  const query = new URLSearchParams();
  for (const key of ["q", "actor", "actorId", "role", "module", "action", "from", "to", "sensitive", "designation", "outcome", "correlationId"] as const) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (page) query.set("page", String(page));
  return query.toString();
}
