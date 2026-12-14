"use client";

import { useState } from "react";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { attendanceMonthBounds, attendanceMonthCells, primaryAttendanceStatus, type CalendarStatus } from "../services/student-attendance-month";

type RecordItem = { id: string; date: string; session: string; subject: string | null; status: CalendarStatus; remarks: string | null };
const styles: Record<CalendarStatus, { label: string; marker: string; color: string; background: string }> = {
  PRESENT: { label: "Present", marker: "P", color: "text-emerald-800 dark:text-emerald-200", background: "bg-emerald-100 dark:bg-emerald-900/60" },
  ABSENT: { label: "Absent", marker: "A", color: "text-red-800 dark:text-red-200", background: "bg-red-100 dark:bg-red-900/60" },
  LEAVE: { label: "Leave", marker: "LV", color: "text-yellow-900 dark:text-yellow-200", background: "bg-yellow-100 dark:bg-yellow-900/60" },
  LATE: { label: "Late", marker: "LT", color: "text-orange-800 dark:text-orange-200", background: "bg-orange-100 dark:bg-orange-900/60" },
};
function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(attendanceMonthBounds(month).from);
}
function shiftMonth(month: string, delta: number) {
  const { from } = attendanceMonthBounds(month);
  from.setUTCMonth(from.getUTCMonth() + delta);
  return from.toISOString().slice(0, 7);
}

export function SelfServiceAttendanceCalendar({ month, firstMonth, lastMonth, currentMonth, records, academicYearId }: {
  month: string; firstMonth: string; lastMonth: string; currentMonth: string; records: RecordItem[]; academicYearId: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const grouped = new Map<string, RecordItem[]>();
  for (const record of records) {
    const entries = grouped.get(record.date) ?? [];
    entries.push(record);
    grouped.set(record.date, entries);
  }
  const selectedRecords = selected ? grouped.get(selected) ?? [] : [];
  const monthHref = (value: string) => "?" + new URLSearchParams({ academicYearId, month: value }).toString();
  const months: { value: string; label: string }[] = [];
  for (let value = firstMonth; value <= lastMonth && months.length < 24; value = shiftMonth(value, 1)) months.push({ value, label: monthLabel(value) });
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const navClass = "inline-flex size-10 items-center justify-center rounded-xl border border-border bg-card hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  return (
    <section className="overflow-hidden rounded-[26px] border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b px-4 py-5 sm:px-6">
        <div><h2 className="flex items-center gap-2 font-bold"><CalendarDays className="size-5 text-primary" /> Attendance calendar</h2><p className="mt-1 text-sm text-muted-foreground">Only the selected month is loaded. Select a date for session details.</p></div>
        <div className="flex items-center gap-2">
          {previous >= firstMonth ? <Link className={navClass} href={monthHref(previous)} prefetch={false} aria-label="Previous month"><ChevronLeft className="size-5" /></Link> : <span className={navClass + " opacity-40"} aria-disabled="true"><ChevronLeft className="size-5" /></span>}
          <h3 className="min-w-32 text-center text-sm font-bold">{monthLabel(month)}</h3>
          {next <= lastMonth ? <Link className={navClass} href={monthHref(next)} prefetch={false} aria-label="Next month"><ChevronRight className="size-5" /></Link> : <span className={navClass + " opacity-40"} aria-disabled="true"><ChevronRight className="size-5" /></span>}
          {month !== currentMonth && <Link href={monthHref(currentMonth)} prefetch={false} className="rounded-lg px-2 py-2 text-xs font-semibold text-primary">Latest month</Link>}
        </div>
      </div>
      <div className="p-3 sm:p-6">
        <div className="mb-4"><WorkspaceFilters filters={[{ name: "month", label: "Month", value: month, options: months }]} /></div>
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(styles).map(([status, style]) => <div key={status} className={"rounded-xl px-3 py-2 " + style.background + " " + style.color}><span className="block text-xs">{style.label}</span><strong className="text-xl tabular-nums">{records.filter(record => record.status === status).length}</strong><span className="ml-1 text-xs">records</span></div>)}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground">{day}</div>)}
          {attendanceMonthCells(month).map((date, index) => {
            if (!date) return <div key={"empty-" + index} aria-hidden="true" />;
            const entries = grouped.get(date) ?? [];
            const statuses = [...new Set(entries.map(entry => entry.status))];
            const primary = primaryAttendanceStatus(statuses);
            const style = primary ? styles[primary] : null;
            const mixed = statuses.length > 1;
            return <button type="button" key={date} aria-pressed={selected === date}
              aria-label={date + ", " + (statuses.length ? statuses.map(status => styles[status].label).join(", ") : "Not recorded")}
              onClick={() => setSelected(date)}
              className={"flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-transparent px-1 py-2 focus-visible:ring-2 focus-visible:ring-primary sm:min-h-20 " + (style ? style.background + " " + style.color : "bg-muted/35 text-muted-foreground") + (selected === date ? " ring-2 ring-primary" : "")}>
              <span className="text-sm font-bold sm:text-base">{Number(date.slice(-2))}</span>
              <span className="text-[10px] font-semibold sm:text-xs">{style ? style.marker + (mixed ? "+" : "") : "—"}</span>
            </button>;
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {Object.values(styles).map(style => <span key={style.label} className="flex items-center gap-1.5"><span className={"size-3 rounded " + style.background + " " + style.color + " border border-current"} />{style.label}</span>)}
          <span>— Not recorded</span><span>+ Mixed statuses</span>
        </div>
        {selected && <div className="mt-5 rounded-2xl border p-4" aria-live="polite">
          <h3 className="font-bold">{new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "UTC" }).format(new Date(selected + "T00:00:00Z"))}</h3>
          {selectedRecords.length ? <div className="mt-3 divide-y">{selectedRecords.map(record => <div key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div><p className="text-sm font-semibold">{record.subject ?? record.session}</p>{record.subject && <p className="text-xs text-muted-foreground">{record.session}</p>}{record.remarks && <p className="break-words text-xs text-muted-foreground">{record.remarks}</p>}</div>
            <span className={"rounded-full px-2 py-1 text-xs font-semibold " + styles[record.status].background + " " + styles[record.status].color}>{styles[record.status].label}</span>
          </div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No attendance recorded. This does not mean absent.</p>}
        </div>}
        {!records.length && <p className="mt-4 text-sm text-muted-foreground">No attendance has been recorded in this month.</p>}
      </div>
    </section>
  );
}
