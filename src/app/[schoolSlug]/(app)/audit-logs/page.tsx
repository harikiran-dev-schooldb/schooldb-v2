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
import { auditQuery, AUDIT_ACTOR_ROLES, type AuditFilters } from "@/lib/audit-filters";
import { auditChange } from "@/lib/audit-review";
import { getAuditLogsPageData } from "@/features/audit-logs/service";

import { FormSelect } from "@/components/common/forms/FormSelect";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { AUDIT_ACTIONS, AUDIT_MODULES } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";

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
  for (const key of ["q", "actor", "actorId", "role", "module", "action", "from", "to", "sensitive", "page", "designation", "outcome", "correlationId"] as const) {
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

  const {
    safeLogs,
    total,
    totalPages,
    totalForSchool,
    todayCount,
    activeActorsCount,
    monthCount,
    sensitiveCount,
    staff,
    latestSession,
  } = await getAuditLogsPageData({
    schoolId: membership.schoolId,
    filters,
    page,
    pageSize: PAGE_SIZE,
  });

  const preserved = filters;
  const hasFilters = Boolean(
    filters.designation || filters.outcome || filters.correlationId || filters.q?.trim() ||
      filters.actor?.trim() ||
      filters.actorId ||
      filters.role ||
      filters.module ||
      filters.action ||
      filters.from ||
      filters.to ||
      filters.sensitive === "1",
  );

  return (
    <PageContainer>
      <div className="schooldb-print-sheet space-y-4 sm:space-y-5">
      <PageHeader
        title="Staff Activity & Audit Centre"
        description="Review staff actions, authenticated sessions and database changes in this school. Times shown in IST."
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          icon={ShieldCheck}
          label={hasFilters ? "Matching activities" : "Recorded activities"}
          value={totalForSchool}
        />
        <Stat icon={Clock3} label="Activities today" value={todayCount} />
        <Stat
          icon={UserRoundCheck}
          label="Recorded users"
          value={activeActorsCount}
        />
        <Stat icon={Activity} label="Activities this month" value={monthCount} />
        <Stat icon={ShieldCheck} label="Sensitive actions today" value={sensitiveCount} />
      </section>
      {filters.actorId && <div className="rounded-xl border bg-card p-3.5 text-sm">
        <strong>Selected user timeline</strong> · Latest observed authenticated session: {latestSession ? formatSchoolDateTimeMedium(latestSession.createdAt) : "Not recorded"}
      </div>}

      <form className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs print:hidden sm:px-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="size-3.5 text-primary" />
            <h2 className="text-sm font-bold tracking-tight">Filter activity</h2>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground/80">
            <Checkbox name="sensitive" value="1" defaultChecked={filters.sensitive === "1"} />
            Sensitive actions only
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-44">
            Search
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Record or ref…"
                className="h-10 rounded-xl bg-card pl-8 text-xs sm:h-9"
              />
            </div>
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-36">
            User
            <Input
              name="actor"
              defaultValue={actor}
              placeholder="User name…"
              className="h-10 rounded-xl bg-card text-xs sm:h-9"
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Staff account
            <FormSelect
              name="actorId"
              ariaLabel="Staff account"
              defaultValue={filters.actorId || ""}
              triggerClassName="h-10 w-full bg-card px-2.5 text-xs sm:h-9 sm:w-auto sm:max-w-[220px]"
              options={[
                { value: "", label: "All users" },
                ...staff.map((item) => ({
                  value: item.userId,
                  label: `${[item.user.firstName, item.user.lastName].filter(Boolean).join(" ") || item.designation || "Staff"} · ${humanize(item.role)}`,
                })),
                ...(filters.actorId && !staff.some((item) => item.userId === filters.actorId)
                  ? [{ value: filters.actorId, label: "Historical account" }]
                  : []),
              ]}
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Role
            <FormSelect
              name="role"
              ariaLabel="Actor role"
              defaultValue={filters.role || ""}
              triggerClassName="h-10 w-full bg-card px-2.5 text-xs sm:h-9 sm:w-auto"
              options={[
                { value: "", label: "All roles" },
                ...AUDIT_ACTOR_ROLES.map((role) => ({ value: role, label: humanize(role) })),
              ]}
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Module
            <FormSelect
              name="module"
              ariaLabel="Module"
              defaultValue={moduleFilter || ""}
              triggerClassName="h-10 w-full bg-card px-2.5 text-xs sm:h-9 sm:w-auto"
              options={[
                { value: "", label: "All modules" },
                ...AUDIT_MODULES.map((item) => ({ value: item, label: humanize(item) })),
              ]}
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Action
            <FormSelect
              name="action"
              ariaLabel="Action"
              defaultValue={action || ""}
              triggerClassName="h-10 w-full bg-card px-2.5 text-xs sm:h-9 sm:w-auto"
              options={[
                { value: "", label: "All actions" },
                ...AUDIT_ACTIONS.map((item) => ({ value: item, label: humanize(item) })),
              ]}
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Designation
            <Input
              name="designation"
              defaultValue={filters.designation}
              maxLength={128}
              placeholder="Any designation"
              className="h-10 w-full rounded-xl bg-card px-2.5 text-xs font-normal sm:h-9 sm:w-[152px]"
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Correlation ID
            <Input
              name="correlationId"
              defaultValue={filters.correlationId}
              maxLength={128}
              placeholder="Request ID"
              className="h-10 w-full rounded-xl bg-card px-2.5 text-xs font-normal sm:h-9 sm:w-[152px]"
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            Outcome
            <FormSelect
              name="outcome"
              ariaLabel="Outcome"
              defaultValue={filters.outcome ?? ""}
              triggerClassName="h-10 w-full bg-card px-2.5 text-xs sm:h-9 sm:w-auto"
              options={[
                { value: "", label: "All outcomes" },
                { value: "SUCCESS", label: "Success" },
                { value: "DENIED", label: "Denied" },
                { value: "UNCERTAIN", label: "Uncertain" },
              ]}
            />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            From
            <Input name="from" type="date" defaultValue={filters.from} className="h-10 w-full rounded-xl bg-card px-2.5 text-xs font-normal sm:h-9 sm:w-[152px]" />
          </label>
          <label className="grid w-full gap-1 text-[11px] font-semibold text-muted-foreground sm:w-auto">
            To
            <Input name="to" type="date" defaultValue={filters.to} className="h-10 w-full rounded-xl bg-card px-2.5 text-xs font-normal sm:h-9 sm:w-[152px]" />
          </label>
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <Button type="submit" size="sm" className="h-10 flex-1 rounded-xl px-4 text-xs sm:h-9 sm:flex-none">
              Apply
            </Button>
            <Button asChild type="button" size="sm" variant="outline" className="h-10 flex-1 rounded-xl px-3.5 text-xs sm:h-9 sm:flex-none">
              <Link href={`/${schoolSlug}/audit-logs`}>Clear</Link>
            </Button>
          </div>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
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
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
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
                    {humanize(log.actorRole)}{log.actorDesignation ? ` · ${log.actorDesignation}` : ""}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-6">
                    {log.summary}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                        log.outcome === "DENIED"
                          ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                          : log.outcome === "UNCERTAIN"
                            ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                      }`}
                    >
                      {humanize(log.outcome)}
                    </span>
                    {log.correlationId ? (
                      <span className="break-all rounded-md border border-border/70 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {log.correlationId}
                      </span>
                    ) : null}
                    {log.approvalRef ? (
                      <span className="break-all rounded-md border border-primary/20 bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                        Approval {log.approvalRef}
                      </span>
                    ) : null}
                  </div>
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
      </div>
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
    <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-black leading-tight tracking-tight tabular-nums text-foreground">
          {value.toLocaleString("en-IN")}
        </p>
        <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
