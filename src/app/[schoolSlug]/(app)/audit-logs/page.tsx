import Link from "next/link";
import { AuditRefresh } from "./audit-refresh";
import { PrintAuditPage } from "./print-button";
import {
  Activity,
  Clock3,
  Filter,
  Search,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { ApiError } from "@/lib/errors";
import { auditWhere, auditQuery, AUDIT_STAFF_ROLES, AUDIT_ACTOR_ROLES, type AuditFilters } from "@/lib/audit-filters";
import { auditToday, auditDateBoundary, auditChange, SENSITIVE_AUDIT_ACTIONS } from "@/lib/audit-review";
import { privacySafeAuditRow } from "@/lib/privacy-safe-projection";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUDIT_ACTIONS, AUDIT_MODULES } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 25;

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function humanize(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}

function badgeVariant(action: string) {
  if (["DELETE", "VOID", "DISABLE"].includes(action))
    return "destructive" as const;
  if (["CREATE", "ENABLE", "COLLECT"].includes(action))
    return "success" as const;
  if (["PUBLISH", "SEND", "IMPORT"].includes(action)) return "info" as const;
  if (["ARCHIVE", "LOCK", "UNLOCK", "CORRECT"].includes(action))
    return "warning" as const;
  return "outline" as const;
}

function pageHref(schoolSlug: string, values: AuditFilters, page: number) {
  return `/${schoolSlug}/audit-logs?${auditQuery(values, page)}`;
}

export default async function AuditLogsPage({ params, searchParams }: Props) {
  const [{ schoolSlug }, raw] = await Promise.all([params, searchParams]);
  const filters: AuditFilters = {};
  for (const key of ["q", "actor", "actorId", "role", "module", "action", "from", "to", "sensitive", "page"] as const) {
    const value = raw[key];
    if (typeof value === "string") filters[key] = value;
  }
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    schoolSlug,
  );
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)) {
    throw new ApiError(403, "Administrator required.");
  }
  const q = filters.q?.trim();
  const actor = filters.actor?.trim();
  const moduleFilter = filters.module;
  const action = filters.action;
  const page = Math.min(100000, Math.max(1, Number.parseInt(filters.page || "1", 10) || 1));
  const where = auditWhere(membership.schoolId, filters);
  const dateKey = auditToday();
  const today = auditDateBoundary(dateKey)!;
  const month = auditDateBoundary(dateKey.slice(0, 7) + "-01")!;
  const schoolScope = { schoolId: membership.schoolId };

  const [logs, total, totalForSchool, todayCount, activeActors, monthCount, sensitiveCount, staff, latestSession] =
    await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          actorUserId: true,
          metadata: true,
          actorName: true,
          actorRole: true,
          module: true,
          action: true,
          entityType: true,
          entityId: true,
          summary: true,
          createdAt: true,
        },
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.count({ where: { schoolId: membership.schoolId } }),
      prisma.auditLog.count({
        where: { schoolId: membership.schoolId, createdAt: { gte: today } },
      }),
      prisma.auditLog.groupBy({
        by: ["actorUserId"],
        where: { schoolId: membership.schoolId, actorUserId: { not: null } },
        _count: { _all: true },
      }),
      prisma.auditLog.count({ where: { ...schoolScope, createdAt: { gte: month } } }),
      prisma.auditLog.count({ where: { ...schoolScope, createdAt: { gte: today }, action: { in: [...SENSITIVE_AUDIT_ACTIONS] } } }),
      prisma.membership.findMany({
        where: { ...schoolScope, role: { in: [...AUDIT_STAFF_ROLES] } },
        select: { userId: true, user: { select: { firstName: true, lastName: true } }, role: true, designation: true },
        orderBy: { userId: "asc" },
      }),
      filters.actorId ? prisma.auditLog.findFirst({
        where: { ...schoolScope, actorUserId: filters.actorId, action: "SESSION_OBSERVED" },
        orderBy: { createdAt: "desc" }, select: { createdAt: true },
      }) : Promise.resolve(null),
    ]);

  const safeLogs = logs.map(privacySafeAuditRow);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const preserved = filters;

  return (
    <PageContainer>
      <PageHeader
        title="Staff Activity & Audit Centre"
        description="Review staff actions, authenticated sessions and database changes in this school. Times shown in IST."
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          icon={ShieldCheck}
          label="Recorded activities"
          value={totalForSchool}
        />
        <Stat icon={Clock3} label="Activities today" value={todayCount} />
        <Stat
          icon={UserRoundCheck}
          label="Recorded users"
          value={activeActors.length}
        />
        <Stat icon={Activity} label="Activities this month" value={monthCount} />
        <Stat icon={ShieldCheck} label="Sensitive actions today" value={sensitiveCount} />
      </section>
      {filters.actorId && <div className="mt-4 rounded-xl border bg-card p-4 text-sm">
        <strong>Selected user timeline</strong> · Latest observed authenticated session: {latestSession ? formatSchoolDateTimeMedium(latestSession.createdAt) : "Not recorded"}
      </div>}

      <form className="mt-6 rounded-2xl border bg-card p-5 shadow-sm print:hidden">
        <div className="mb-4 flex items-center gap-2">
          <Filter className="size-4 text-indigo-600" />
          <h2 className="font-bold">Filter activity</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1.5 text-sm font-medium">
            Search
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Record or reference"
                className="pl-9"
              />
            </div>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            User
            <Input
              name="actor"
              defaultValue={actor}
              placeholder="Search user name"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Staff account
            <select name="actorId" defaultValue={filters.actorId || ""} className="h-10 w-full rounded-xl border bg-background px-3 text-sm">
              <option value="">All recorded users</option>
              {staff.map(item => <option key={item.userId} value={item.userId}>{[item.user.firstName, item.user.lastName].filter(Boolean).join(" ") || item.designation || "Staff"} · {humanize(item.role)}</option>)}
              {filters.actorId && !staff.some(item => item.userId === filters.actorId) && <option value={filters.actorId}>Historical account</option>}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Actor role
            <select name="role" defaultValue={filters.role || ""} className="h-10 w-full rounded-xl border bg-background px-3 text-sm">
              <option value="">All roles</option>
              {AUDIT_ACTOR_ROLES.map(role => <option key={role} value={role}>{humanize(role)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="sensitive" value="1" defaultChecked={filters.sensitive === "1"} />
            Sensitive actions only
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Module
            <select
              name="module"
              defaultValue={moduleFilter || ""}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30"
            >
              <option value="">All modules</option>
              {AUDIT_MODULES.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Action
            <select
              name="action"
              defaultValue={action || ""}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30"
            >
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            From date
            <Input name="from" type="date" defaultValue={filters.from} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            To date
            <Input name="to" type="date" defaultValue={filters.to} />
          </label>
          <div className="flex items-end gap-2 md:col-span-2">
            <Button type="submit" className="flex-1 md:flex-none">
              Apply filters
            </Button>
            <Button asChild type="button" variant="outline">
              <Link href={`/${schoolSlug}/audit-logs`}>Clear</Link>
            </Button>
          </div>
        </div>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="font-bold">Activity history</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {total} matching record{total === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <AuditRefresh />
            <PrintAuditPage />
            <Badge variant="outline">Newest first</Badge>
            <Button asChild variant="outline" size="sm"><a href={`/${schoolSlug}/audit-logs/export?${auditQuery(filters)}`}>Export Excel</a></Button>
          </div>
        </div>

        {safeLogs.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Activity className="size-6" />
            </div>
            <h3 className="mt-4 font-bold">No activity found</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Only recorded audit events appear here. Direct database changes and actions without audit instrumentation may be absent. Try clearing the current filters.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {safeLogs.map((log) => {
              const change = auditChange(log.entityType, log.metadata);
              return (
              <article
                key={log.id}
                className="grid gap-3 p-5 transition-colors hover:bg-muted/30 lg:grid-cols-[11rem_9rem_minmax(0,1fr)_12rem] lg:items-center"
              >
                <div>
                  <Badge variant={badgeVariant(log.action)}>
                    {humanize(log.action)}
                  </Badge>
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    {humanize(log.module)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{log.actorUserId ? <Link className="hover:underline" href={pageHref(schoolSlug, { ...filters, actor: undefined, actorId: log.actorUserId }, 1)}>{log.actorName}</Link> : log.actorName}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {humanize(log.actorRole)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-6">
                    {log.summary}
                  </p>
                  {change && <p className="mt-1 text-xs text-muted-foreground">Before: {change.before} → After: {change.after}</p>}
                  {log.action.startsWith("DB_") && <p className="mt-1 text-xs text-muted-foreground">Database-level evidence; no human actor is attributed. A separate application event may describe the same operation.</p>}
                  {log.action === "SESSION_OBSERVED" && <p className="mt-1 text-xs text-muted-foreground">Authenticated workspace access, not a new password or OTP verification.</p>}
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {humanize(log.entityType)}
                    {log.entityId ? ` · ${log.entityId}` : ""}
                  </p>
                </div>
                <time
                  className="text-xs font-medium text-muted-foreground lg:text-right"
                  dateTime={log.createdAt.toISOString()}
                >
                    {formatSchoolDateTimeMedium(log.createdAt)}
                </time>
              </article>
            ); })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-4 print:hidden">
            <p className="text-xs text-muted-foreground">
              Page {Math.min(page, totalPages)} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className={page <= 1 ? "pointer-events-none opacity-50" : ""}
              >
                <Link
                  href={pageHref(schoolSlug, preserved, Math.max(1, page - 1))}
                >
                  Previous
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className={
                  page >= totalPages ? "pointer-events-none opacity-50" : ""
                }
              >
                <Link
                  href={pageHref(
                    schoolSlug,
                    preserved,
                    Math.min(totalPages, page + 1),
                  )}
                >
                  Next
                </Link>
              </Button>
            </div>
          </div>
        )}
      </section>
    </PageContainer>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="size-5" />
      </div>
      <p className="mt-4 text-3xl font-black tracking-tight">
        {value.toLocaleString("en-IN")}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
