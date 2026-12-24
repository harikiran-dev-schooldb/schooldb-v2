import { auditWhere, type AuditFilters } from "@/lib/audit-filters";
import { auditDateBoundary, auditToday } from "@/lib/audit-review";
import { privacySafeAuditRow } from "@/lib/privacy-safe-projection";
import { findAuditLogsPageData } from "./repository";

export async function getAuditLogsPageData(params: {
  schoolId: string;
  filters: AuditFilters;
  page: number;
  pageSize: number;
}) {
  const where = auditWhere(params.schoolId, params.filters);
  const dateKey = auditToday();
  const today = auditDateBoundary(dateKey)!;
  const month = auditDateBoundary(dateKey.slice(0, 7) + "-01")!;

  const [
    logs,
    total,
    totalForSchool,
    todayCount,
    activeActors,
    monthCount,
    sensitiveCount,
    staff,
    latestSession,
  ] = await findAuditLogsPageData({
    schoolId: params.schoolId,
    where,
    skip: (params.page - 1) * params.pageSize,
    take: params.pageSize,
    today,
    month,
    actorId: params.filters.actorId,
  });

  return {
    safeLogs: logs.map(privacySafeAuditRow),
    total,
    totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    totalForSchool,
    todayCount,
    activeActorsCount: activeActors.length,
    monthCount,
    sensitiveCount,
    staff,
    latestSession,
  };
}
