"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Loader2,
  LockKeyhole,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PaginationBar } from "@/components/common/PaginationBar";
import {
  AcademicYearSelect,
  ClassSelect,
  SectionSelect,
} from "@/components/common/select";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { refreshTable } from "@/lib/table-event";

import { useAttendanceHistory } from "../hooks/useAttendanceHistory";
import { AttendanceUnlockRequestsPanel } from "./AttendanceUnlockRequestsPanel";

type Props = {
  schoolSlug: string;
};

export function AttendanceHistory({ schoolSlug }: Props) {
  const router = useRouter();

  const [academicYearId, setAcademicYearId] = useState("");
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [locking, setLocking] = useState(false);
  const [lockConfirmationOpen, setLockConfirmationOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, loading } = useAttendanceHistory({
    academicYearId,
    syllabusId,
    branchId,
    classId,
    sectionId,
    date,
    status,
  });

  function changeClass(value: string) {
    setClassId(value);
    setSectionId("");
    setPage(1);
  }

  function openSession(sessionId: string) {
    router.push(`/${schoolSlug}/attendance/session/${sessionId}`);
  }

  function clearFilters() {
    setAcademicYearId("");
    setSyllabusId("");
    setBranchId("");
    setClassId("");
    setSectionId("");
    setDate("");
    setStatus("");
    setPage(1);
  }

  async function lockAllAttendance() {
    if (!academicYearId) {
      toast.error("Please select an academic year.");
      return;
    }

    if (!date) {
      toast.error("Please select an attendance date.");
      return;
    }

    try {
      setLocking(true);

      const response = await fetch("/api/v1/attendance/lock-all", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          academicYearId,
          attendanceDate: date,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.message ?? "Failed to lock attendance sessions.",
        );
      }

      if (result?.data?.incompleteCount > 0) {
        toast.warning(
          `${result.data.incompleteCount} attendance session(s) are incomplete. Please mark all students before locking.`,
        );

        return;
      }

      toast.success(
        result?.message ?? "All attendance sessions have been locked.",
      );
      refreshTable("attendance");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to lock attendance sessions.",
      );
    } finally {
      setLocking(false);
    }
  }

  function getSessionLabel(type: string) {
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

  const sessions = data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil(sessions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleSessions = sessions.slice((safePage - 1) * pageSize, safePage * pageSize);

  const completedSessions = sessions.filter((session) => session.completed);
  const pendingSessions = sessions.length - completedSessions.length;
  const selectedDateLabel = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not selected";

  const hasFilters =
    Boolean(academicYearId) ||
    Boolean(syllabusId) ||
    Boolean(branchId) ||
    Boolean(classId) ||
    Boolean(sectionId) ||
    Boolean(date) ||
    Boolean(status);

  return (
    <>
      <div className="space-y-5 pb-10">
        {/* Header */}
        <div className="workspace-page-header">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                <CalendarDays className="size-5" />
              </div>

              <div>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  Attendance History
                </h1>

                <p className="mt-1 text-sm text-muted-foreground">
                  View, review and manage previously recorded attendance
                  sessions.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {date &&
                academicYearId &&
                !status &&
                !loading &&
                sessions.length > 0 && (
                  <Button
                    type="button"
                    onClick={() => setLockConfirmationOpen(true)}
                    disabled={locking}
                    className="gap-2 rounded-xl"
                  >
                    {locking ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-4" />
                    )}

                    {locking ? "Locking..." : "Lock All Attendance"}
                  </Button>
                )}

              {!loading && data && (
                <div className="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 text-sm tabular-nums">
                  <span className="font-semibold">
                    {data.total.toLocaleString("en-IN")}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {data.total === 1 ? "Session" : "Sessions"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <AttendanceUnlockRequestsPanel onOpenSession={openSession} />

        {/* Filters */}
        <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                <Filter className="size-4" />
              </div>

              <div>
                <h2 className="text-sm font-bold">Filters</h2>

                <p className="text-xs text-muted-foreground">
                  Narrow down attendance sessions.
                </p>
              </div>
            </div>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                Clear Filters
              </Button>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <AcademicYearSelect
              value={academicYearId}
              onChange={(value) => {
                setAcademicYearId(value);
                setPage(1);
              }}
            />

            <SyllabusSelect
              value={syllabusId}
              allowAll
              onChange={(value) => {
                setSyllabusId(value);
                setBranchId("");
                setClassId("");
                setSectionId("");
                setPage(1);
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
                setPage(1);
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
              onChange={(value) => {
                setSectionId(value);
                setPage(1);
              }}
            />

            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <input
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setPage(1);
                }}
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                aria-label="Filter by attendance date"
              />
            </div>

            <Select
              value={status || "ALL"}
              onValueChange={(value) => {
                setStatus(value === "ALL" ? "" : value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by attendance status">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-border/70 bg-card shadow-xs">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-indigo-600 dark:text-indigo-400" />
              Loading attendance history...
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && sessions.length === 0 && (
          <div className="rounded-2xl border border-border/70 bg-card p-10 text-center shadow-xs">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
              <CalendarDays className="size-6 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">No attendance records found</h3>

            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {hasFilters
                ? "No attendance sessions match the selected filters."
                : "There are no attendance sessions available yet."}
            </p>

            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                className="mt-5 rounded-xl"
                onClick={clearFilters}
              >
                Clear Filters
              </Button>
            )}
          </div>
        )}

        {/* Session List */}
        {!loading && sessions.length > 0 && (
          <div className="space-y-3">
            {visibleSessions.map((item) => {
              const attendanceDate = new Date(
                item.attendanceDate,
              ).toLocaleDateString(undefined, {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });

              return (
                <div
                  key={item.id}
                  className="group rounded-2xl border border-border/70 bg-card p-4 shadow-xs transition-all hover:border-indigo-500/35 hover:shadow-sm"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold tracking-tight">
                          {item.className} - {item.sectionName}
                        </h3>

                        <span className="rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                          {getSessionLabel(item.sessionType)}
                        </span>

                        {item.completed ? (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            <CheckCircle2 className="size-3.5" />
                            Completed
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            <Clock className="size-3.5" />
                            Pending
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <CalendarDays className="size-3.5" />
                          <span>{attendanceDate}</span>
                        </div>

                        {item.subjectName && (
                          <span className="truncate">{item.subjectName}</span>
                        )}

                        {item.periodName && (
                          <span className="truncate">{item.periodName}</span>
                        )}

                        {item.teacherName && (
                          <span className="truncate">{item.teacherName}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 tabular-nums xl:justify-end">
                      <div
                        title="Total Students"
                        className="flex min-w-[70px] items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3 py-1.5 text-sm font-medium"
                      >
                        <Users className="size-4 text-muted-foreground" />
                        <span>{item.totalStudents}</span>
                      </div>

                      <div
                        title="Present"
                        className="flex min-w-[70px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 py-1.5 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="size-4" />
                        <span>{item.present}</span>
                      </div>

                      <div
                        title="Absent"
                        className="flex min-w-[70px] items-center justify-center gap-1.5 rounded-xl bg-rose-500/12 px-3 py-1.5 text-sm font-semibold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      >
                        <XCircle className="size-4" />
                        <span>{item.absent}</span>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openSession(item.id)}
                        className="gap-1.5 rounded-xl sm:ml-1"
                      >
                        <Eye className="size-4" />
                        View
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}

            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={sessions.length}
              itemLabel="sessions"
              pageSizeOptions={[10, 25, 50]}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={lockConfirmationOpen}
        onOpenChange={(open) => {
          if (!locking) setLockConfirmationOpen(open);
        }}
        eyebrow="Secure attendance"
        icon={LockKeyhole}
        tone="warning"
        title={`Lock attendance for ${selectedDateLabel}?`}
        description="Confirm that every register has been reviewed before securing the attendance records."
        details={[
          {
            label: "Attendance date",
            value: selectedDateLabel,
          },
          {
            label: "Total sessions",
            value: sessions.length,
          },
          {
            label: "Completed",
            value: completedSessions.length,
          },
          {
            label: "Pending",
            value: pendingSessions,
          },
        ]}
        consequence={
          pendingSessions > 0
            ? `${pendingSessions} session${pendingSessions === 1 ? " is" : "s are"} still incomplete. No attendance will be locked until every student has been marked.`
            : "Once locked, these attendance sessions can no longer be edited. Review the totals carefully before continuing."
        }
        confirmLabel="Lock all attendance"
        pending={locking}
        onConfirm={() => void lockAllAttendance()}
      />
    </>
  );
}
