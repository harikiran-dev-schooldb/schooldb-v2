"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, CalendarMinus, CheckCircle2, ChevronLeft, ChevronRight, Clock3, XCircle } from "lucide-react";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { attendanceMonthBounds, attendanceMonthCells, primaryAttendanceStatus, type CalendarStatus } from "../services/student-attendance-month";

type RecordItem = { id: string; date: string; session: string; subject: string | null; status: CalendarStatus; remarks: string | null };
const palette = {
  PRESENT: { label: "Present", short: "P", icon: CheckCircle2, text: "text-emerald-700 dark:text-emerald-300", surface: "bg-emerald-50/80 dark:bg-emerald-950/35", border: "border-emerald-200 dark:border-emerald-800/65", dot: "bg-emerald-500", pill: "bg-emerald-100 dark:bg-emerald-900/70" },
  ABSENT: { label: "Absent", short: "A", icon: XCircle, text: "text-rose-700 dark:text-rose-300", surface: "bg-rose-50/80 dark:bg-rose-950/35", border: "border-rose-200 dark:border-rose-800/65", dot: "bg-rose-500", pill: "bg-rose-100 dark:bg-rose-900/70" },
  LEAVE: { label: "Leave", short: "LV", icon: CalendarMinus, text: "text-yellow-800 dark:text-yellow-300", surface: "bg-yellow-50/80 dark:bg-yellow-950/35", border: "border-yellow-300/80 dark:border-yellow-800/65", dot: "bg-yellow-500", pill: "bg-yellow-100 dark:bg-yellow-900/70" },
  LATE: { label: "Late", short: "LT", icon: Clock3, text: "text-orange-700 dark:text-orange-300", surface: "bg-orange-50/80 dark:bg-orange-950/35", border: "border-orange-200 dark:border-orange-800/65", dot: "bg-orange-500", pill: "bg-orange-100 dark:bg-orange-900/70" },
} satisfies Record<CalendarStatus, { label: string; short: string; icon: typeof CalendarDays; text: string; surface: string; border: string; dot: string; pill: string }>;

function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(attendanceMonthBounds(month).from);
}
function shiftMonth(month: string, delta: number) {
  const { from } = attendanceMonthBounds(month);
  from.setUTCMonth(from.getUTCMonth() + delta);
  return from.toISOString().slice(0, 7);
}
function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
}

export function SelfServiceAttendanceCalendar({ month, firstMonth, lastMonth, currentMonth, records, academicYearId, today }: {
  month: string; firstMonth: string; lastMonth: string; currentMonth: string; records: RecordItem[]; academicYearId: string; today: string;
}) {
  const grouped = useMemo(() => {
    const map = new Map<string, RecordItem[]>();
    for (const record of records) {
      const entries = map.get(record.date) ?? [];
      entries.push(record);
      map.set(record.date, entries);
    }
    return map;
  }, [records]);
  const defaultDate = [...grouped.keys()].filter(date => date.startsWith(month + "-")).sort().at(-1) ?? (today.startsWith(month) ? today : month + "-01");
  const [chosenDate, setSelected] = useState<string | null>(null);
  const selected = chosenDate?.startsWith(month + "-") ? chosenDate : defaultDate;
  const selectedRecords = grouped.get(selected) ?? [];
  const months: { value: string; label: string }[] = [];
  for (let value = firstMonth; value <= lastMonth && months.length < 60; value = shiftMonth(value, 1)) months.push({ value, label: monthLabel(value) });
  const monthHref = (value: string) => "?" + new URLSearchParams({ academicYearId, month: value }).toString();
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const navClass = "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  return (
    <section className="overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="size-5" /></span>
          <div><h2 className="font-bold tracking-tight">Attendance calendar</h2><p className="mt-0.5 text-xs text-muted-foreground">Monthly overview · select a date for details</p></div>
        </div>
        <div className="flex w-full items-end gap-2 sm:w-auto">
          {previous >= firstMonth ? <Link className={navClass} href={monthHref(previous)} prefetch={false} aria-label="Previous month"><ChevronLeft className="size-4" /></Link> : <span className={navClass + " opacity-35"} aria-disabled="true"><ChevronLeft className="size-4" /></span>}
          <div className="min-w-0 flex-1 sm:min-w-48"><WorkspaceFilters compact filters={[{ name: "month", label: "Month", value: month, options: months }]} /></div>
          {next <= lastMonth ? <Link className={navClass} href={monthHref(next)} prefetch={false} aria-label="Next month"><ChevronRight className="size-4" /></Link> : <span className={navClass + " opacity-35"} aria-disabled="true"><ChevronRight className="size-4" /></span>}
          {month !== currentMonth && <Link href={monthHref(currentMonth)} prefetch={false} className="self-end rounded-lg px-2 py-3 text-xs font-semibold text-primary hover:bg-muted">Latest</Link>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 sm:gap-3 sm:p-5">
        {(Object.keys(palette) as CalendarStatus[]).map(status => {
          const style = palette[status];
          const Icon = style.icon;
          return <div key={status} className="flex items-center gap-2 rounded-xl border border-border/70 bg-background/50 p-2.5 sm:p-3">
            <span className={"grid size-9 shrink-0 place-items-center rounded-lg " + style.pill + " " + style.text}><Icon className="size-4" /></span>
            <div><p className="text-xs font-medium text-muted-foreground">{style.label}</p><p className="text-xl font-bold tabular-nums">{records.filter(record => record.status === status).length}</p></div>
          </div>;
        })}
      </div>
      <div className="grid gap-4 px-3 pb-4 sm:px-5 sm:pb-5 2xl:grid-cols-[minmax(0,1fr)_minmax(230px,0.35fr)]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-border/80">
          <div className="grid grid-cols-7 border-b bg-muted/35">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <div key={day} className="py-3 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs">{day}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1 p-1.5 sm:gap-1.5 sm:p-2">
            {attendanceMonthCells(month).map((date, index) => {
              if (!date) return <div key={"empty-" + index} aria-hidden="true" className="min-h-14 rounded-lg bg-muted/15 sm:min-h-20" />;
              const entries = grouped.get(date) ?? [];
              const statuses = [...new Set(entries.map(entry => entry.status))];
              const primary = primaryAttendanceStatus(statuses);
              const style = primary ? palette[primary] : null;
              const mixed = statuses.length > 1;
              const isToday = today === date;
              const active = selected === date;
              const Icon = style?.icon;
              return <button key={date} type="button" aria-pressed={active} aria-current={isToday ? "date" : undefined}
                aria-label={dateLabel(date) + ", " + (statuses.length ? statuses.map(status => palette[status].label).join(", ") : "Not recorded")}
                onClick={() => setSelected(date)}
                className={"group relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-0.5 py-2 transition-[background-color,border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-20 " +
                  (style ? style.surface + " " + style.border : "border-border/50 bg-background hover:bg-muted/40") +
                  (active ? " ring-2 ring-inset ring-primary" : "")}>
                {style && <span className={"absolute inset-x-0 top-0 h-0.5 " + style.dot} />}
                <span className={"text-sm font-bold tabular-nums sm:text-lg " + (isToday ? "grid size-6 place-items-center rounded-full bg-primary text-primary-foreground sm:size-7" : "text-foreground")}>{Number(date.slice(-2))}</span>
                {style && Icon ? <span className={"inline-flex max-w-full items-center gap-0.5 rounded-md px-1 py-0.5 text-[10px] font-semibold sm:gap-1 sm:px-1.5 sm:text-[10px] " + style.pill + " " + style.text}>
                  <Icon className="hidden size-3 shrink-0 sm:block" /><span className="hidden truncate lg:inline">{style.label}</span><span className="lg:hidden">{style.short}</span>{mixed && "+"}
                </span> : <span className="text-xs text-muted-foreground/65">—</span>}
              </button>;
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border/70 bg-muted/15 px-3 py-3 text-[11px] text-muted-foreground">
            {Object.values(palette).map(style => <span key={style.label} className="flex items-center gap-1.5"><span className={"size-2.5 rounded-full " + style.dot} />{style.label}</span>)}
            <span>— Not recorded</span><span>+ Mixed</span>
          </div>
        </div>
        <aside className="min-w-0 rounded-xl border border-border/80 bg-muted/20 p-4" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Selected day</p>
          <h3 className="mt-1 text-base font-bold">{dateLabel(selected)}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{selectedRecords.length} recorded session{selectedRecords.length === 1 ? "" : "s"}</p>
          {selectedRecords.length ? <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto">{selectedRecords.map(record => {
            const style = palette[record.status];
            return <div key={record.id} className="rounded-lg border border-border/70 bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><p className="min-w-0 break-words text-sm font-semibold">{record.subject ?? record.session}</p><span className={"rounded-md px-2 py-1 text-[10px] font-semibold " + style.pill + " " + style.text}>{style.label}</span></div>
              {record.subject && <p className="mt-1 text-xs text-muted-foreground">{record.session}</p>}
              {record.remarks && <p className="mt-2 break-words text-xs text-muted-foreground">{record.remarks}</p>}
            </div>;
          })}</div> : <p className="mt-4 rounded-lg border border-dashed p-3 text-xs leading-5 text-muted-foreground">No attendance was recorded. Unrecorded dates are not absences.</p>}
        </aside>
      </div>
    </section>
  );
}
