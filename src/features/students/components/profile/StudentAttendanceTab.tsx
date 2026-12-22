"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  TrendingUp,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AcademicYearSelect } from "@/components/common/select";
import { RemoteCombobox } from "@/components/common/combobox/RemoteCombobox";
import { PaginationBar } from "@/components/common/PaginationBar";

type AttendanceRecord = {
  id: string;
  status: string;
  session: {
    attendanceDate: string;
    class: { name: string } | null;
    section: { name: string } | null;
    subject: { name: string } | null;
    period: { name: string } | null;
  };
};

type MonthlyAttendance = {
  month: string;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  percentage: number;
};

type AttendanceData = {
  student: {
    id: string;
    admissionNo: string;
    fullName: string;
  };
  academicYear: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
  } | null;
  summary: {
    workingDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    percentage: number;
  };
  monthly: MonthlyAttendance[];
  records: AttendanceRecord[];
};

type Props = {
  studentId: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatMonth(value: string) {
  const [year, month] = value.split("-");
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function academicYearMonths(academicYear: AttendanceData["academicYear"]) {
  if (!academicYear) return [];
  const startMonth = academicYear.startDate.slice(0, 7);
  const endMonth = academicYear.endDate.slice(0, 7);
  const cursor = new Date(`${startMonth}-01T00:00:00.000Z`);
  const end = new Date(`${endMonth}-01T00:00:00.000Z`);
  const months: string[] = [];

  while (cursor <= end) {
    months.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return months.reverse();
}

function defaultAttendanceMonth(academicYear: AttendanceData["academicYear"]) {
  const months = academicYearMonths(academicYear);
  const currentMonth = currentMonthKey();

  if (months.includes(currentMonth)) return currentMonth;
  if (months.length === 0) return currentMonth;

  const oldestMonth = months.at(-1) ?? currentMonth;
  const newestMonth = months[0] ?? currentMonth;

  if (currentMonth < oldestMonth) return oldestMonth;
  return newestMonth;
}

function getStatus(status: string) {
  switch (status) {
    case "PRESENT":
      return {
        label: "Present",
        className:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
        icon: CheckCircle2,
      };
    case "LATE":
      return {
        label: "Late",
        className:
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
        icon: Clock3,
      };
    case "ABSENT":
      return {
        label: "Absent",
        className:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300",
        icon: XCircle,
      };
    default:
      return {
        label: status,
        className:
          "border-border bg-muted/60 text-muted-foreground",
        icon: AlertCircle,
      };
  }
}

const kpiToneStyles = {
  emerald: {
    card: "border-t-[3px] border-t-emerald-600",
    icon: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    value: "text-emerald-700 dark:text-emerald-400",
  },
  rose: {
    card: "border-t-[3px] border-t-rose-600",
    icon: "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
    value: "text-rose-700 dark:text-rose-400",
  },
  amber: {
    card: "border-t-[3px] border-t-amber-500",
    icon: "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    value: "text-amber-700 dark:text-amber-400",
  },
} as const;

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: React.ElementType;
  tone: keyof typeof kpiToneStyles;
}) {
  const styles = kpiToneStyles[tone];
  return (
    <div
      className={`premium-card flex items-start justify-between gap-3 rounded-2xl border border-border/85 p-3.5 ${styles.card}`}
    >
      <div className="min-w-0">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {title}
        </p>
        <p className={`mt-1 text-2xl font-bold tabular-nums ${styles.value}`}>
          {value}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <div
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg shadow-xs ${styles.icon}`}
      >
        <Icon className="size-4.5" />
      </div>
    </div>
  );
}

export function StudentAttendanceTab({ studentId }: Props) {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    let cancelled = false;

    async function loadAttendance() {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (selectedAcademicYearId) {
          params.set("academicYearId", selectedAcademicYearId);
        }

        const response = await fetch(
          `/api/v1/students/${studentId}/attendance${params.size ? `?${params.toString()}` : ""}`,
          { cache: "no-store" },
        );
        const result = await response.json();
        if (cancelled) return;

        if (!response.ok || !result.success) {
          console.error("Failed to load attendance:", result.message);
          setData(null);
          return;
        }

        setData(result.data);
        setSelectedAcademicYearId(result.data.academicYear?.id ?? "");
        setSelectedMonth(defaultAttendanceMonth(result.data.academicYear));
        setPage(1);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load student attendance:", error);
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAttendance();
    return () => {
      cancelled = true;
    };
  }, [selectedAcademicYearId, studentId]);

  function handleAcademicYearChange(value: string) {
    if (value === selectedAcademicYearId) return;
    setSelectedAcademicYearId(value);
    setSelectedMonth("");
    setPage(1);
  }

  function handleMonthChange(value: string) {
    setSelectedMonth(value);
    setPage(1);
  }

  const sortedRecords = useMemo(() => {
    if (!data) return [];
    return data.records
      .filter(
        (record) =>
          selectedMonth === "all" ||
          record.session.attendanceDate.slice(0, 7) === selectedMonth,
      )
      .sort(
        (a, b) =>
          new Date(b.session.attendanceDate).getTime() -
          new Date(a.session.attendanceDate).getTime(),
      );
  }, [data, selectedMonth]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, safePage, pageSize]);

  const monthOptions = useMemo(() => {
    if (!data) return [];
    const yearMonths = academicYearMonths(data.academicYear);
    const recordedMonths = data.records.map((record) =>
      record.session.attendanceDate.slice(0, 7),
    );
    return Array.from(new Set([...yearMonths, ...recordedMonths])).sort((a, b) =>
      b.localeCompare(a),
    );
  }, [data]);

  const monthSelectOptions = useMemo(
    () => [
      { id: "all", label: "All months" },
      ...monthOptions.map((month) => ({
        id: month,
        label: formatMonth(month),
      })),
    ],
    [monthOptions],
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-2xl bg-muted"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (!data) {
    return (
      <Card className="rounded-2xl border-dashed">
        <CardContent className="flex min-h-[260px] flex-col items-center justify-center text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted">
            <AlertCircle className="size-6 text-muted-foreground" />
          </div>
          <h3 className="mt-4 font-semibold">Attendance unavailable</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Attendance records could not be loaded for this student.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Attendance"
          value={`${data.summary.percentage}%`}
          description="Overall attendance"
          icon={TrendingUp}
          tone={data.summary.percentage >= 75 ? "emerald" : "rose"}
        />
        <SummaryCard
          title="Present"
          value={data.summary.presentDays}
          description={`${data.summary.workingDays} working days`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryCard
          title="Absent"
          value={data.summary.absentDays}
          description="Days absent"
          icon={XCircle}
          tone="rose"
        />
        <SummaryCard
          title="Late"
          value={data.summary.lateDays}
          description="Late attendance days"
          icon={Clock3}
          tone="amber"
        />
      </div>

      {/* Monthly Summary */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <CalendarDays className="size-3.5" />
            </span>
            Monthly Attendance
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {data.monthly.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No monthly attendance data available.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-sm">
                <thead>
                  <tr className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                    <th className="px-5 py-2.5 text-left font-bold">Month</th>
                    <th className="px-5 py-2.5 text-center font-bold">Working</th>
                    <th className="px-5 py-2.5 text-center font-bold">Present</th>
                    <th className="px-5 py-2.5 text-center font-bold">Absent</th>
                    <th className="px-5 py-2.5 text-center font-bold">Late</th>
                    <th className="px-5 py-2.5 text-right font-bold">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.monthly.map((month) => (
                    <tr
                      key={month.month}
                      className="transition-colors odd:bg-card even:bg-muted/20 hover:bg-secondary/30"
                    >
                      <td className="px-5 py-3 font-medium">
                        {formatMonth(month.month)}
                      </td>
                      <td className="px-5 py-3 text-center tabular-nums">
                        {month.workingDays}
                      </td>
                      <td className="px-5 py-3 text-center font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {month.presentDays}
                      </td>
                      <td className="px-5 py-3 text-center font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                        {month.absentDays}
                      </td>
                      <td className="px-5 py-3 text-center font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                        {month.lateDays}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-bold tabular-nums ${
                          month.percentage >= 75
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {month.percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Records */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="gap-4 border-b border-border/75 bg-muted/30 pb-3.5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
                <CalendarDays className="size-3.5" />
              </span>
              Attendance History
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Detailed attendance sessions for this student
              {data.academicYear ? ` in ${data.academicYear.name}` : ""}.
            </p>
          </div>

          <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-auto">
            <div className="w-full sm:min-w-[210px]">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Academic year
              </p>
              <AcademicYearSelect
                value={selectedAcademicYearId}
                onChange={handleAcademicYearChange}
                disabled={loading}
                autoSelectActive={false}
              />
            </div>

            <div className="w-full sm:min-w-[210px]">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Month
              </p>
              <RemoteCombobox
                options={monthSelectOptions}
                value={selectedMonth}
                onChange={handleMonthChange}
                disabled={loading || !selectedAcademicYearId}
                placeholder="Choose month"
                searchPlaceholder="Search months..."
                emptyMessage="No months found."
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {sortedRecords.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center p-8 text-center">
              <CalendarDays className="size-7 text-muted-foreground" />
              <p className="mt-3 font-medium">No attendance records</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedMonth === "all"
                  ? "Attendance has not been recorded for this student."
                  : `No sessions were recorded in ${formatMonth(selectedMonth)}.`}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-sm">
                  <thead>
                    <tr className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                      <th className="px-5 py-2.5 text-left font-bold">Date</th>
                      <th className="px-5 py-2.5 text-left font-bold">Class</th>
                      <th className="px-5 py-2.5 text-left font-bold">Section</th>
                      <th className="px-5 py-2.5 text-left font-bold">Subject</th>
                      <th className="px-5 py-2.5 text-left font-bold">Period</th>
                      <th className="px-5 py-2.5 text-center font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {paginatedRecords.map((record) => {
                      const status = getStatus(record.status);
                      const StatusIcon = status.icon;

                      return (
                        <tr
                          key={record.id}
                          className="transition-colors odd:bg-card even:bg-muted/20 hover:bg-secondary/30"
                        >
                          <td className="px-5 py-3.5 whitespace-nowrap font-medium tabular-nums">
                            {formatDate(record.session.attendanceDate)}
                          </td>
                          <td className="px-5 py-3.5">
                            {record.session?.class?.name ?? "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            {record.session?.section?.name ?? "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            {record.session?.subject?.name ?? "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            {record.session?.period?.name ?? "—"}
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.className}`}
                            >
                              <StatusIcon className="size-3.5" />
                              {status.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="border-t px-4 py-3">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={sortedRecords.length}
                  itemLabel="sessions"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
