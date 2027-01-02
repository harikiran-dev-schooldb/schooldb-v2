"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertTriangle,
  CalendarDays,
  FileText,
  GraduationCap,
  ShieldAlert,
  Users,
} from "lucide-react";

import { PaginationBar } from "@/components/common/PaginationBar";
import {
  AcademicYearSelect,
  ClassSelect,
  SectionSelect,
} from "@/components/common/select";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClearFiltersButton } from "@/components/common/crud";
import { StudentFollowUpLink, useCanCreateStudentFollowUp } from "@/features/student-follow-ups/components/StudentFollowUpLink";

type Props = {
  schoolSlug: string;
};

type Student = {
  studentId: string;
  rollNo: number | null;
  class?: { name: string; displayOrder?: number } | null;
  section?: { name: string; displayOrder?: number } | null;
  admissionNo: string;
  fullName: string;
  total: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  attendancePercentage: number;
};

type ReportData = {
  threshold: number;
  totalStudents: number;
  lowAttendanceCount: number;
  studentsWithoutAttendance: number;
  students: Student[];
};

type ReportRequest = { url: string; attempt: number };
type ReportResult = { request: ReportRequest } & (
  | { data: ReportData; error?: never }
  | { error: string; data?: never }
);

export function LowAttendanceReport({ schoolSlug }: Props) {
  const router = useRouter();
  const canCreateFollowUp = useCanCreateStudentFollowUp("LOW_ATTENDANCE");

  const [academicYearId, setAcademicYearId] = useState("");
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [threshold, setThreshold] = useState("75");

  const [reportResult, setReportResult] = useState<ReportResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  function changeClass(value: string) {
    setClassId(value);
    setSectionId("");
  }

  function clearFilters() {
    setAcademicYearId("");
    setSyllabusId("");
    setBranchId("");
    setClassId("");
    setSectionId("");
    setFromDate("");
    setToDate("");
    setThreshold("75");
  }

  const request = useMemo<ReportRequest | null>(() => {
    const parsedThreshold = Number(threshold);
    if (
      !academicYearId ||
      !Number.isFinite(parsedThreshold) ||
      parsedThreshold < 0 ||
      parsedThreshold > 100
    ) {
      return null;
    }

    const params = new URLSearchParams({
      academicYearId,
      threshold: String(parsedThreshold),
    });
    if (syllabusId) params.set("syllabusId", syllabusId);
    if (branchId) params.set("branchId", branchId);
    if (classId) params.set("classId", classId);
    if (sectionId) params.set("sectionId", sectionId);
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);

    return { url: `/api/v1/attendance/reports/low?${params}`, attempt };
  }, [academicYearId, syllabusId, branchId, classId, sectionId, fromDate, toDate, threshold, attempt]);

  useEffect(() => {
    if (!request) return;
    const activeRequest = request;
    const controller = new AbortController();
    const { signal } = controller;

    async function loadReport() {
      try {
        const response = await fetch(activeRequest.url, { signal, cache: "no-store" });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          throw new Error(result?.message || "Failed to load the low attendance report.");
        }
        if (!signal.aborted) setReportResult({ request: activeRequest, data: result.data });
      } catch (error) {
        if (!signal.aborted) {
          setReportResult({
            request: activeRequest,
            error: error instanceof Error ? error.message : "Failed to load the low attendance report.",
          });
        }
      }
    }

    void loadReport();
    return () => controller.abort();
  }, [request]);

  const currentReport = reportResult?.request === request ? reportResult : null;
  const data = currentReport?.data;
  const loading = Boolean(request && !currentReport);


  const allStudents = data?.students ?? [];
  const safePage = Math.min(page, Math.max(1, Math.ceil(allStudents.length / pageSize)));
  const paginatedStudents = allStudents.slice((safePage - 1) * pageSize, safePage * pageSize);

  function retryReport() {
    setAttempt((previous) => previous + 1);
  }

  function openStudent(studentId: string) {
    router.push(
      `/${schoolSlug}/attendance/reports/student?studentId=${studentId}&academicYearId=${academicYearId}`,
    );
  }

  const hasInvalidThreshold =
    threshold !== "" &&
    (Number.isNaN(Number(threshold)) ||
      Number(threshold) < 0 ||
      Number(threshold) > 100);
  const hasFilters = Boolean(
    academicYearId || syllabusId || branchId || classId || sectionId || fromDate || toDate ||
    threshold !== "75",
  );

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="workspace-page-header flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
            <ShieldAlert className="h-5 w-5" />
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Low Attendance Report
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Identify students whose attendance requires attention.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/35 dark:text-rose-300">
          Below selected threshold
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />

            <div>
              <p className="text-sm font-medium">Report Filters</p>
              <p className="text-xs text-muted-foreground">
                Narrow the report by class, section, date, or attendance level.
              </p>
            </div>
          </div>
          {hasFilters ? (
            <ClearFiltersButton onClick={clearFilters} label="Clear filters" />
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AcademicYearSelect
            value={academicYearId}
            onChange={setAcademicYearId}
          />

          <SyllabusSelect
            value={syllabusId}
            allowAll
            onChange={(value) => {
              setSyllabusId(value);
              setBranchId("");
              setClassId("");
              setSectionId("");
            }}
          />

          <AcademicBranchSelect
            syllabusId={syllabusId}
            value={branchId}
            allowAll
            onChange={(value) => {
              setBranchId(value);
              setClassId("");
              setSectionId("");
            }}
          />

          <ClassSelect
            syllabusId={syllabusId}
            branchId={branchId}
            value={classId}
            onChange={changeClass}
          />

          <SectionSelect
            classId={classId}
            value={sectionId}
            onChange={setSectionId}
          />

          {/* From Date */}
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              aria-label="From date"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* To Date */}
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              aria-label="To date"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Threshold */}
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
              %
            </span>

            <input
              type="number"
              min={0}
              max={100}
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              placeholder="Threshold"
              aria-label="Attendance threshold"
              className="h-10 w-full rounded-xl border border-input bg-card pl-8 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        {hasInvalidThreshold && (
          <p className="mt-3 text-xs font-medium text-destructive">
            Threshold must be between 0 and 100.
          </p>
        )}
      </div>

      {/* Empty state */}
      {!academicYearId ? (
        <div className="rounded-2xl border bg-card p-12 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <FileText className="h-5 w-5 text-muted-foreground" />
          </div>

          <p className="font-medium">Select an academic year</p>

          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Choose an academic year to identify students below the attendance
            threshold.
          </p>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border bg-card p-12 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">
            Loading low attendance report...
          </p>
        </div>
      ) : currentReport?.error ? (
        <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
          <p className="text-sm text-destructive" role="alert">{currentReport.error}</p>
          <button type="button" className="mt-2 text-sm font-medium text-primary hover:underline" onClick={retryReport}>
            Try again
          </button>
        </div>
      ) : data ? (
        <>
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryCard
              label="Students Evaluated"
              value={data.totalStudents}
              description="Students with attendance records"
              icon={<Users className="h-5 w-5" />}
            />

            <SummaryCard
              label="Requires Attention"
              value={data.lowAttendanceCount}
              description="Students below the attendance threshold"
              icon={<AlertTriangle className="h-5 w-5" />}
              className="text-red-600"
            />

            <SummaryCard
              label="Attendance Threshold"
              value={`${data.threshold}%`}
              description="Students below this percentage are listed"
              icon={<GraduationCap className="h-5 w-5" />}
              className="text-amber-600"
            />
          </div>

          {data.studentsWithoutAttendance > 0 ? (
            <div className="flex items-start gap-3 rounded-2xl border border-brand-accent/25 bg-brand-accent/10 px-4 py-3 text-sm text-brand-accent dark:border-brand-accent/25 dark:bg-brand-accent/15 dark:text-brand-accent">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent dark:bg-brand-accent/25 dark:text-brand-accent">
                <FileText className="size-4" />
              </div>
              <div>
                <p className="font-semibold">
                  {data.studentsWithoutAttendance} {data.studentsWithoutAttendance === 1 ? "student has" : "students have"} no attendance data
                </p>
                <p className="mt-0.5 text-xs leading-5 text-brand-accent dark:text-brand-accent/80">
                  They are excluded from this report until at least one attendance session is recorded.
                </p>
              </div>
            </div>
          ) : null}

          {/* Students */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="font-semibold">
                    Students Below {data.threshold}% Attendance
                  </h2>

                  <p className="text-sm text-muted-foreground">
                    Review individual student attendance and take action where
                    required.
                  </p>
                </div>
              </div>

              <div className="rounded-full bg-red-500/10 px-3 py-1.5 text-sm font-semibold text-red-600">
                {data.lowAttendanceCount} Students
              </div>
            </div>

            {data.students.length === 0 ? (
              <div className="p-12 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10 text-green-600">
                  <GraduationCap className="h-5 w-5" />
                </div>

                <p className="font-medium">
                  {data.totalStudents === 0
                    ? "No attendance data available"
                    : "No low-attendance students"}
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  {data.totalStudents === 0
                    ? "Record attendance to begin evaluating students against this threshold."
                    : "All evaluated students are meeting the selected attendance threshold."}
                </p>
              </div>
            ) : (
              <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left">
                      <th className="px-5 py-3 font-medium text-muted-foreground">
                        Roll No
                      </th>

                      <th className="px-4 py-3 font-medium text-muted-foreground">
                        Student
                      </th>

                      <th className="px-4 py-3 font-medium text-muted-foreground">
                        Class &amp; Sec
                      </th>

                      <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                        Total
                      </th>

                      <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                        Present
                      </th>

                      <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                        Absent
                      </th>

                      <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                        Late
                      </th>

                      <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                        Leave
                      </th>

                      <th className="px-5 py-3 text-right font-medium text-muted-foreground">
                        Attendance
                      </th>
                      {canCreateFollowUp && (
                        <th className="px-5 py-3 text-right font-medium text-muted-foreground">Actions</th>
                      )}
                    </tr>
                  </thead>

                  <tbody>
                    {paginatedStudents.map((student) => (
                      <tr
                        key={student.studentId}
                        className="border-b transition-colors last:border-0 hover:bg-muted/30"
                      >
                        <td className="px-5 py-4 text-muted-foreground tabular-nums">
                          {student.rollNo ?? "-"}
                        </td>

                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => openStudent(student.studentId)}
                            className="group flex items-center gap-3 text-left"
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground transition group-hover:bg-primary/10 group-hover:text-primary">
                              {student.fullName.charAt(0).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <span className="block font-medium group-hover:text-primary group-hover:underline">
                                {student.fullName}
                              </span>
                              <span className="block font-mono text-xs text-muted-foreground">
                                {student.admissionNo}
                              </span>
                            </div>
                          </button>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                          {[student.class?.name, student.section?.name]
                            .filter(Boolean)
                            .join(" · ") || "-"}
                        </td>

                        <td className="px-4 py-4 text-center">
                          {student.total}
                        </td>

                        <td className="px-4 py-4 text-center font-medium text-green-600">
                          {student.present}
                        </td>

                        <td className="px-4 py-4 text-center font-medium text-red-600">
                          {student.absent}
                        </td>

                        <td className="px-4 py-4 text-center font-medium text-amber-600">
                          {student.late}
                        </td>

                        <td className="px-4 py-4 text-center font-medium text-info">
                          {student.leave}
                        </td>

                        <td className="px-5 py-4 text-right">
                          <span className="inline-flex min-w-[68px] justify-center rounded-full bg-red-500/10 px-3 py-1 text-xs font-bold text-red-600">
                            {student.attendancePercentage}%
                          </span>
                        </td>
                        {canCreateFollowUp && (
                          <td className="px-5 py-4 text-right">
                            <StudentFollowUpLink schoolSlug={schoolSlug} origin={{ studentId: student.studentId, academicYearId, source: "LOW_ATTENDANCE" }} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={safePage}
                pageSize={pageSize}
                totalItems={allStudents.length}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
                itemLabel="students"
                className="border-t border-border/60 px-5 py-3.5"
              />
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
  icon,
  className = "",
}: {
  label: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs ring-1 ring-border/40 transition-all hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>

          <p
            className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${className}`}
          >
            {value}
          </p>
        </div>

        <div
          className={`flex size-10 items-center justify-center rounded-xl bg-muted/80 ${className}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
