"use client";

import { useEffect, useState } from "react";

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Loader2,
  RotateCcw,
  UserCheck,
  UserX,
} from "lucide-react";

import { toast } from "sonner";

import { FormField } from "@/components/common/forms";
import { PaginationBar } from "@/components/common/PaginationBar";
import { AcademicYearSelect } from "@/components/common/select/AcademicYearSelect";
import { SearchableStudentSelect } from "@/components/common/select/SearchableStudentSelect";
import { Button } from "@/components/ui/button";

type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "LEAVE";

type AttendanceRecord = {
  id: string;
  status: AttendanceStatus;

  session: {
    attendanceDate: string;

    sessionType: "DAILY" | "MORNING" | "AFTERNOON" | "PERIOD";

    class: {
      name: string;
    };

    section: {
      name: string;
    };

    subject?: {
      name: string;
    } | null;

    period?: {
      name: string;
    } | null;

    teacher?: {
      fullName: string;
    } | null;
  };
};

type ReportData = {
  summary: {
    total: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    attendancePercentage: number;
  };

  records: AttendanceRecord[];
};

export function StudentAttendanceReport() {
  const [academicYearId, setAcademicYearId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const hasRequiredFilters = Boolean(academicYearId && studentId);

  const hasFilters =
    Boolean(academicYearId) ||
    Boolean(studentId) ||
    Boolean(fromDate) ||
    Boolean(toDate);

  useEffect(() => {
    if (!academicYearId || !studentId) {
      return;
    }

    let cancelled = false;

    async function loadReport() {
      try {
        setLoading(true);

        const params = new URLSearchParams({
          academicYearId,
          studentId,
        });

        if (fromDate) {
          params.set("fromDate", fromDate);
        }

        if (toDate) {
          params.set("toDate", toDate);
        }

        const response = await fetch(
          `/api/v1/attendance/reports/student?${params.toString()}`,
          {
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (cancelled) {
          return;
        }

        if (!response.ok || !result.success) {
          toast.error(result.message || "Failed to load attendance report.");
          setData(null);
          return;
        }

        setData(result.data);
        setPage(1);
      } catch {
        if (!cancelled) {
          toast.error("Failed to load attendance report.");
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadReport();

    return () => {
      cancelled = true;
    };
  }, [academicYearId, studentId, fromDate, toDate]);

  const records = data?.records ?? [];
  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRecords = records.slice((safePage - 1) * pageSize, safePage * pageSize);

  function clearFilters() {
    setAcademicYearId("");
    setStudentId("");
    setFromDate("");
    setToDate("");
    setData(null);
    setPage(1);
  }

  function handleAcademicYearChange(value: string) {
    setAcademicYearId(value);
    setStudentId("");
    setData(null);
    setPage(1);
  }

  function statusLabel(status: AttendanceStatus) {
    switch (status) {
      case "PRESENT":
        return "Present";
      case "ABSENT":
        return "Absent";
      case "LATE":
        return "Late";
      case "LEAVE":
        return "Leave";
    }
  }

  function statusClass(status: AttendanceStatus) {
    switch (status) {
      case "PRESENT":
        return "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
      case "ABSENT":
        return "border-rose-500/25 bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
      case "LATE":
        return "border-amber-500/25 bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300";
      case "LEAVE":
        return "border-sky-500/25 bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300";
    }
  }

  function sessionTypeLabel(type: AttendanceRecord["session"]["sessionType"]) {
    switch (type) {
      case "DAILY":
        return "Daily";
      case "MORNING":
        return "Morning";
      case "AFTERNOON":
        return "Afternoon";
      case "PERIOD":
        return "Period";
      default:
        return type;
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* HEADER */}
      <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <FileText className="size-5" />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Student Attendance Report
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                Review attendance performance and detailed attendance history
                for an individual student.
              </p>
            </div>
          </div>

          {data && (
            <div className="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 text-sm tabular-nums">
              <span className="font-semibold">
                {data.records.length.toLocaleString("en-IN")}
              </span>{" "}
              <span className="text-muted-foreground">
                {data.records.length === 1 ? "Record" : "Records"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* FILTERS */}
      <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Filter className="size-4" />
            </div>

            <div>
              <h2 className="text-sm font-bold">Report Filters</h2>

              <p className="text-xs text-muted-foreground">
                Select an academic year and student to generate the report.
              </p>
            </div>
          </div>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="gap-2"
            >
              <RotateCcw className="size-4" />
              Clear Filters
            </Button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <FormField label="Academic Year">
            <AcademicYearSelect
              value={academicYearId}
              onChange={handleAcademicYearChange}
            />
          </FormField>

          <FormField label="From Date">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </FormField>

          <FormField label="To Date">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </FormField>
        </div>

        <div className="mt-5 border-t border-border/60 pt-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold">Student scope</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Narrow the assigned students by syllabus, branch, class, and
              section, then choose a student.
            </p>
          </div>

          <SearchableStudentSelect
            value={studentId}
            onChange={setStudentId}
            academicYearId={academicYearId}
          />
        </div>
      </div>

      {/* INITIAL EMPTY STATE */}
      {!hasRequiredFilters && (
        <div className="rounded-2xl border border-border/70 bg-card p-10 text-center shadow-xs">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
            <UserCheck className="size-6 text-muted-foreground" />
          </div>

          <h3 className="font-semibold">Select a student</h3>

          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Select an academic year and student to view attendance statistics
            and detailed attendance records.
          </p>
        </div>
      )}

      {/* LOADING */}
      {hasRequiredFilters && loading && (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-border/70 bg-card shadow-xs">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-indigo-600 dark:text-indigo-400" />
            Loading attendance report...
          </div>
        </div>
      )}

      {/* REPORT */}
      {hasRequiredFilters && !loading && data && (
        <>
          {/* SUMMARY */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <SummaryCard
              label="Total"
              value={data.summary.total}
              icon={<FileText className="size-4" />}
              ringClass="ring-border/40"
              iconClass="bg-muted text-muted-foreground"
              valueClass="text-foreground"
            />

            <SummaryCard
              label="Present"
              value={data.summary.present}
              icon={<CheckCircle2 className="size-4" />}
              ringClass="ring-emerald-500/15 dark:ring-emerald-400/20"
              iconClass="bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300"
              valueClass="text-emerald-600 dark:text-emerald-400"
            />

            <SummaryCard
              label="Absent"
              value={data.summary.absent}
              icon={<UserX className="size-4" />}
              ringClass="ring-rose-500/15 dark:ring-rose-400/20"
              iconClass="bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
              valueClass="text-rose-600 dark:text-rose-400"
            />

            <SummaryCard
              label="Late"
              value={data.summary.late}
              icon={<Clock className="size-4" />}
              ringClass="ring-amber-500/15 dark:ring-amber-400/20"
              iconClass="bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
              valueClass="text-amber-600 dark:text-amber-400"
            />

            <SummaryCard
              label="Leave"
              value={data.summary.leave}
              icon={<UserCheck className="size-4" />}
              ringClass="ring-sky-500/15 dark:ring-sky-400/20"
              iconClass="bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300"
              valueClass="text-sky-600 dark:text-sky-400"
            />

            <SummaryCard
              label="Attendance"
              value={`${data.summary.attendancePercentage}%`}
              icon={<CheckCircle2 className="size-4" />}
              ringClass="ring-indigo-500/20 dark:ring-indigo-400/25"
              iconClass="bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
              valueClass="text-indigo-600 dark:text-indigo-400"
            />
          </div>

          {/* RECORDS */}
          <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
            <div className="flex flex-col gap-3 border-b border-border/60 bg-muted/20 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold tracking-tight">
                  Attendance Records
                </h2>

                <p className="mt-0.5 text-xs text-muted-foreground">
                  Detailed attendance history for the selected period.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-background px-3 py-1.5 text-xs tabular-nums">
                <span className="font-semibold">
                  {data.records.length.toLocaleString("en-IN")}
                </span>{" "}
                <span className="text-muted-foreground">Records</span>
              </div>
            </div>

            {data.records.length === 0 ? (
              <div className="p-10 text-center">
                <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted">
                  <CalendarDays className="size-5 text-muted-foreground" />
                </div>

                <p className="font-medium">No attendance records found</p>

                <p className="mt-1 text-sm text-muted-foreground">
                  No records are available for the selected date range.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="px-5 py-3 font-semibold">Date</th>
                        <th className="px-5 py-3 font-semibold">Session</th>
                        <th className="px-5 py-3 font-semibold">Class</th>
                        <th className="px-5 py-3 font-semibold">Subject</th>
                        <th className="px-5 py-3 font-semibold">Period</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {visibleRecords.map((record) => (
                        <tr
                          key={record.id}
                          className="border-b border-border/50 transition-colors last:border-0 hover:bg-muted/30"
                        >
                          <td className="whitespace-nowrap px-5 py-3.5 font-medium tabular-nums">
                            {new Date(
                              record.session.attendanceDate,
                            ).toLocaleDateString(undefined, {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>

                          <td className="px-5 py-3.5">
                            <span className="rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-xs font-medium text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                              {sessionTypeLabel(record.session.sessionType)}
                            </span>
                          </td>

                          <td className="px-5 py-3.5">
                            {record.session.class.name}
                            <span className="mx-1 text-muted-foreground">
                              -
                            </span>
                            {record.session.section.name}
                          </td>

                          <td className="px-5 py-3.5 text-muted-foreground">
                            {record.session.subject?.name ?? "—"}
                          </td>

                          <td className="px-5 py-3.5 text-muted-foreground">
                            {record.session.period?.name ?? "—"}
                          </td>

                          <td className="px-5 py-3.5">
                            <span
                              className={[
                                "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                                statusClass(record.status),
                              ].join(" ")}
                            >
                              {statusLabel(record.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={records.length}
                  itemLabel="records"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                  className="border-t border-border/60 px-5 py-3.5"
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  ringClass = "ring-border/40",
  iconClass = "bg-muted text-muted-foreground",
  valueClass = "text-foreground",
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  ringClass?: string;
  iconClass?: string;
  valueClass?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-border/70 bg-card p-4 shadow-xs ring-1 transition-all hover:shadow-sm ${ringClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>

        <div
          className={`flex size-8 items-center justify-center rounded-lg ${iconClass}`}
        >
          {icon}
        </div>
      </div>

      <p
        className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}
      >
        {value}
      </p>
    </div>
  );
}
