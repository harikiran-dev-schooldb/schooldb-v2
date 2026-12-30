"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock3,
  LayoutGrid,
  List,
  Loader2,
  RotateCcw,
  Search,
  UserCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { EmptyPanel, formatDate, OperationsData, Row, useOperationMutation } from "./shared";

type StaffStatus = "PRESENT" | "ABSENT" | "HALF_DAY" | "ON_LEAVE";
type FilterKey = "ALL" | "UNMARKED" | StaffStatus;

const statusOptions: Array<{
  value: StaffStatus;
  label: string;
  short: string;
  activeClass: string;
  ringClass: string;
  avatarClass: string;
  badgeVariant: "success" | "destructive" | "warning" | "info";
}> = [
  {
    value: "PRESENT",
    label: "Present",
    short: "P",
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-xs hover:bg-emerald-700 hover:text-white",
    ringClass: "border-emerald-500/35 bg-emerald-500/[0.03]",
    avatarClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    badgeVariant: "success",
  },
  {
    value: "ABSENT",
    label: "Absent",
    short: "A",
    activeClass: "bg-rose-600 text-white border-rose-600 shadow-xs hover:bg-rose-700 hover:text-white",
    ringClass: "border-rose-500/40 bg-rose-500/[0.04]",
    avatarClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    badgeVariant: "destructive",
  },
  {
    value: "HALF_DAY",
    label: "Half day",
    short: "H",
    activeClass: "bg-amber-500 text-white border-amber-500 shadow-xs hover:bg-amber-600 hover:text-white",
    ringClass: "border-amber-500/40 bg-amber-500/[0.04]",
    avatarClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    badgeVariant: "warning",
  },
  {
    value: "ON_LEAVE",
    label: "On leave",
    short: "L",
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-xs hover:bg-sky-700 hover:text-white",
    ringClass: "border-sky-500/40 bg-sky-500/[0.04]",
    avatarClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    badgeVariant: "info",
  },
];

const OPTION_BY_STATUS = new Map(statusOptions.map((option) => [option.value, option]));

function schoolDateKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function statusMap(rows: Row[]) {
  return new Map(
    rows.flatMap((row) => {
      const teacherId = String(row.teacherId ?? "");
      const status = String(row.status ?? "") as StaffStatus;
      return teacherId && OPTION_BY_STATUS.has(status)
        ? [[teacherId, status] as const]
        : [];
    }),
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StaffAttendanceCards({ data }: { data: OperationsData }) {
  const { pending, mutate } = useOperationMutation();
  const teachers = useMemo(() => data.teachers ?? [], [data.teachers]);
  const today = useMemo(() => schoolDateKey(), []);
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState<Row[]>(data.attendance ?? []);
  const [statuses, setStatuses] = useState<Map<string, StaffStatus>>(() => statusMap(data.attendance ?? []));
  const [loadingDate, setLoadingDate] = useState(false);
  const [dateLoadFailed, setDateLoadFailed] = useState(false);
  const dateRequest = useRef<AbortController | null>(null);
  const todayRows = useRef<Row[]>(data.attendance ?? []);
  useEffect(() => () => dateRequest.current?.abort(), []);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");

  async function changeDate(nextDate: string) {
    dateRequest.current?.abort();
    const controller = new AbortController();
    dateRequest.current = controller;
    setDate(nextDate);
    setDateLoadFailed(false);
    setRows([]);
    setStatuses(new Map());
    if (nextDate === today) {
      const nextRows = todayRows.current;
      setRows(nextRows);
      setStatuses(statusMap(nextRows));
      setLoadingDate(false);
      return;
    }

    setLoadingDate(true);
    try {
      const response = await fetch(`/api/v1/operations?kind=staff-attendance&date=${encodeURIComponent(nextDate)}`, { signal: controller.signal });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load attendance.");
      const nextRows = (result.data as { attendance: Row[] }).attendance ?? [];
      setRows(nextRows);
      setStatuses(statusMap(nextRows));
    } catch (error) {
      if (controller.signal.aborted) return;
      setDateLoadFailed(true);
      toast.error(error instanceof Error ? error.message : "Unable to load attendance.");
    } finally {
      if (!controller.signal.aborted) setLoadingDate(false);
    }
  }

  const summary = useMemo(() => {
    const values = [...statuses.values()];
    return {
      present: values.filter((status) => status === "PRESENT").length,
      absent: values.filter((status) => status === "ABSENT").length,
      halfDay: values.filter((status) => status === "HALF_DAY").length,
      onLeave: values.filter((status) => status === "ON_LEAVE").length,
      marked: values.length,
      unmarked: Math.max(0, teachers.length - values.length),
    };
  }, [statuses, teachers.length]);

  const filteredTeachers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return teachers.filter((teacher) => {
      const status = statuses.get(teacher.id);
      if (filter === "UNMARKED" && status) return false;
      if (filter !== "ALL" && filter !== "UNMARKED" && status !== filter) return false;
      if (!needle) return true;
      return `${teacher.fullName} ${teacher.employeeId} ${teacher.designation ?? ""}`
        .toLowerCase()
        .includes(needle);
    });
  }, [filter, search, statuses, teachers]);

  const allMarked = teachers.length > 0 && summary.unmarked === 0;
  const hasChanges = teachers.some((teacher) => statuses.has(teacher.id));
  const progressPct = teachers.length > 0 ? Math.round((summary.marked / teachers.length) * 100) : 0;

  function markAllPresent() {
    setStatuses(new Map(teachers.map((teacher) => [teacher.id, "PRESENT" as StaffStatus])));
  }

  function clearAll() {
    setStatuses(new Map());
  }

  function setStatus(teacherId: string, status: StaffStatus) {
    setStatuses((previous) => {
      const next = new Map(previous);
      next.set(teacherId, status);
      return next;
    });
  }

  function save() {
    if (loadingDate || dateLoadFailed) {
      toast.error("Reload this date successfully before saving attendance.");
      return;
    }
    if (!allMarked) {
      toast.error("Mark every staff member before saving. Start with ‘Mark everyone present’.");
      return;
    }
    mutate(
      "SAVE_STAFF_ATTENDANCE",
      { date, records: teachers.map((teacher) => ({ teacherId: teacher.id, status: statuses.get(teacher.id) })) },
      {
        success: "Staff attendance saved.",
        after: () => {
          const saved = teachers.map((teacher) => ({ teacherId: teacher.id, status: statuses.get(teacher.id), date }));
          if (date === today) todayRows.current = saved;
          setRows(saved);
        },
      },
    );
  }

  const filterPills: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "ALL", label: "All", count: teachers.length },
    { key: "UNMARKED", label: "Unmarked", count: summary.unmarked },
    { key: "PRESENT", label: "Present", count: summary.present },
    { key: "ABSENT", label: "Absent", count: summary.absent },
    { key: "HALF_DAY", label: "Half day", count: summary.halfDay },
    { key: "ON_LEAVE", label: "Leave", count: summary.onLeave },
  ];

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden border-primary/15 shadow-sm">
        <div className="h-1 bg-primary" />
        <CardHeader className="gap-4 pb-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <Users className="size-4" />
              <span className="text-[11px] font-bold uppercase tracking-[0.16em]">Daily staff register</span>
            </div>
            <CardTitle className="mt-1.5 text-xl">Mark everyone present first</CardTitle>
            <CardDescription className="mt-1 max-w-2xl text-xs leading-5 sm:text-sm">
              Start with one tap, then switch only staff who are absent, half day, or on leave. Skip creating a register on school holidays.
            </CardDescription>
          </div>
          <div className="w-full sm:w-44">
            <label htmlFor="staff-attendance-date" className="text-xs font-semibold text-muted-foreground">
              Attendance date
            </label>
            <Input
              id="staff-attendance-date"
              className="mt-1.5 h-9"
              type="date"
              value={date}
              disabled={pending}
              max={today}
              onChange={(event) => void changeDate(event.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {dateLoadFailed && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p>Attendance for this date could not be loaded. Retry before marking or saving.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void changeDate(date)}>Retry</Button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Summary label="Staff" value={teachers.length} icon={<Users className="size-4" />} />
            <Summary label="Present" value={summary.present} tone="emerald" icon={<UserCheck className="size-4" />} />
            <Summary label="Absent" value={summary.absent} tone="rose" icon={<UserRoundX className="size-4" />} />
            <Summary label="Unmarked" value={summary.unmarked} tone="amber" icon={<Clock3 className="size-4" />} />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-muted/25 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className={cn("size-4 shrink-0", allMarked ? "text-emerald-600 dark:text-emerald-400" : "text-primary")} />
                <span>
                  {allMarked
                    ? `All ${teachers.length} staff marked — ready to save`
                    : `${summary.marked} of ${teachers.length} marked (${summary.unmarked} remaining)`}
                </span>
              </div>
              <div className="h-1.5 max-w-md overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all duration-300", allMarked ? "bg-emerald-500" : "bg-primary")}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasChanges && (
                <Button type="button" size="sm" variant="ghost" onClick={clearAll} disabled={loadingDate || pending}>
                  <RotateCcw className="size-3.5" /> Reset
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={markAllPresent}
                disabled={loadingDate || pending || !teachers.length}
              >
                <UserCheck className="size-4" /> Mark everyone present
              </Button>
              <Button type="button" size="sm" onClick={save} disabled={loadingDate || dateLoadFailed || pending || !allMarked || !hasChanges}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Save attendance
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Compact search, status filters, and Cards/List view toggle */}
      {teachers.length > 0 && (
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {filterPills.map((pill) => {
              const active = filter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilter(pill.key)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  <span>{pill.label}</span>
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] tabular-nums", active ? "bg-white/20 text-primary-foreground" : "bg-muted text-foreground/80")}>
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or ID…"
                aria-label="Search staff"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <div className="inline-flex shrink-0 rounded-xl border border-border/80 bg-card p-0.5" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                title="Card view"
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-lg transition-colors",
                  viewMode === "cards" ? "bg-primary/12 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                title="Compact list view"
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-lg transition-colors",
                  viewMode === "list" ? "bg-primary/12 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {loadingDate ? (
        <div className="flex items-center justify-center rounded-2xl border border-dashed p-10 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading this date…
        </div>
      ) : !teachers.length ? (
        <EmptyPanel title="No active staff" description="Add an active staff member before opening the attendance register." />
      ) : !filteredTeachers.length ? (
        <EmptyPanel title="No matching staff" description="Try clearing the search query or choosing another status filter." />
      ) : viewMode === "cards" ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredTeachers.map((teacher) => {
            const status = statuses.get(teacher.id);
            const meta = status ? OPTION_BY_STATUS.get(status) : undefined;
            return (
              <div
                key={teacher.id}
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border bg-card p-3.5 shadow-xs transition-all hover:shadow-sm",
                  meta ? meta.ringClass : "border-border/80 hover:border-primary/30",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold",
                      meta ? meta.avatarClass : "bg-muted text-muted-foreground",
                    )}
                  >
                    {initials(teacher.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{teacher.fullName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {teacher.employeeId}
                      {teacher.designation ? ` · ${teacher.designation}` : ""}
                    </p>
                  </div>
                  <Badge variant={meta ? meta.badgeVariant : "outline"} className="shrink-0 text-[10px]">
                    {meta ? meta.label : "Unmarked"}
                  </Badge>
                </div>

                {/* Single sleek 4-way status bar */}
                <div className="grid grid-cols-4 gap-1 rounded-xl border border-border/70 bg-muted/35 p-1">
                  {statusOptions.map((option) => {
                    const selected = status === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${teacher.fullName}: ${option.label}`}
                        title={option.label}
                        onClick={() => setStatus(teacher.id, option.value)}
                        className={cn(
                          "h-7 rounded-lg border text-[11px] font-semibold transition-all whitespace-nowrap",
                          selected
                            ? option.activeClass
                            : "border-transparent bg-transparent text-muted-foreground hover:bg-card hover:text-foreground",
                        )}
                      >
                        {option.value === "HALF_DAY" ? "Half" : option.value === "ON_LEAVE" ? "Leave" : option.label}
                      </button>
                    );
                  })}
                </div>

                {status === "ABSENT" && (
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    <BellRing className="size-3 shrink-0" /> App alert queued on save
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-border/80">
          <div className="divide-y divide-border/60">
            {filteredTeachers.map((teacher) => {
              const status = statuses.get(teacher.id);
              const meta = status ? OPTION_BY_STATUS.get(status) : undefined;
              return (
                <div
                  key={teacher.id}
                  className={cn(
                    "flex flex-col gap-2.5 px-4 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    status === "ABSENT" && "bg-rose-500/[0.04]",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                        meta ? meta.avatarClass : "bg-muted text-muted-foreground",
                      )}
                    >
                      {initials(teacher.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{teacher.fullName}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {teacher.employeeId}
                        {teacher.designation ? ` · ${teacher.designation}` : ""}
                        {status === "ABSENT" ? " · Alert queued on save" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border/70 bg-muted/35 p-1">
                    {statusOptions.map((option) => {
                      const selected = status === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          aria-label={`${teacher.fullName}: ${option.label}`}
                          onClick={() => setStatus(teacher.id, option.value)}
                          className={cn(
                            "h-7 rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all",
                            selected
                              ? option.activeClass
                              : "border-transparent bg-transparent text-muted-foreground hover:bg-card hover:text-foreground",
                          )}
                        >
                          {option.value === "HALF_DAY" ? "Half" : option.value === "ON_LEAVE" ? "Leave" : option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {rows.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Showing saved entries for {formatDate(`${date}T00:00:00.000Z`)}. Changing an absence back to present does not resend an alert.
        </p>
      )}
    </div>
  );
}

function Summary({
  label,
  value,
  icon,
  tone = "slate",
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: "slate" | "emerald" | "rose" | "amber";
}) {
  const styles = {
    slate: "bg-muted text-muted-foreground",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    rose: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-3">
      <span className={`rounded-lg p-2 ${styles[tone]}`}>{icon}</span>
      <div>
        <p className="text-lg font-bold tabular-nums leading-tight">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
