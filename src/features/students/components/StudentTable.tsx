"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  CalendarCheck2,
  IndianRupee,
  RotateCcw,
  UserRound,
  UsersRound,
  WalletCards,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataGrid } from "@/components/datagrid/DataGrid";
import { studentColumns } from "../columns";
import { useStudentTable } from "../hooks/useStudentTable";
import { StudentToolbar } from "./StudentToolbar";
import { AddStudentButton } from "./AddStudentButton";
import { useSchool } from "@/contexts/school-context";
import { hasModuleAccess } from "@/lib/staff-permissions";
import {
  StudentStatus,
  STUDENT_STATUS_OPTIONS,
} from "../constants/student-status";

type DirectorySummary = {
  academicYearName: string | null;
  activeStudents: number;
  genderCounts: { male: number; female: number; other: number };
  attendance: {
    present: number;
    marked: number;
    percentage: number;
  } | null;
  fees: { paid: number; outstanding: number } | null;
  classes: Array<{ classId: string }>;
};

function formatCurrency(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function StudentTable() {
  const { membership, school } = useSchool();
  const [filterMessage, setFilterMessage] = useState("");
  const [summary, setSummary] = useState<DirectorySummary | null>(null);
  const filterKey = `schooldb:student-filters:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const canManageStudents = hasModuleAccess(membership, "STUDENTS", "MANAGE");
  const {
    students,
    loading,
    error,
    reload,
    page,
    setPage,
    pageSize,
    total,
    totalPages,
    search,
    setSearch,
    status,
    setStatus,
    classId,
    setClassId,
    sectionId,
    setSectionId,
    syllabusId,
    setSyllabusId,
    branchId,
    setBranchId,
    gender,
    setGender,
    rteFilter,
    setRteFilter,
  } = useStudentTable();

  useEffect(() => {
    const controller = new AbortController();
    async function loadSummary() {
      const params = new URLSearchParams();
      if (syllabusId) params.set("syllabusId", syllabusId);
      if (branchId) params.set("branchId", branchId);
      if (classId) params.set("classId", classId);
      if (sectionId) params.set("sectionId", sectionId);
      if (gender !== "ALL") params.set("gender", gender);
      if (rteFilter !== "ALL") params.set("isRte", String(rteFilter === "RTE"));

      try {
        const response = await fetch(`/api/v1/students/summary?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (response.ok && result.success && result.data) {
          setSummary(result.data as DirectorySummary);
        } else {
          setSummary(null);
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setSummary(null);
        }
      }
    }
    void loadSummary();
    return () => controller.abort();
  }, [syllabusId, branchId, classId, sectionId, gender, rteFilter]);

  const statusLabel =
    STUDENT_STATUS_OPTIONS.find((option) => option.value === status)?.label.toLowerCase() ??
    "matching";
  const hasActiveFilters = Boolean(
    search ||
      syllabusId ||
      branchId ||
      classId ||
      sectionId ||
      gender !== "ALL" ||
      rteFilter !== "ALL" ||
      status !== StudentStatus.ACTIVE,
  );

  function clearFilters() {
    setSearch("");
    setSyllabusId("");
    setBranchId("");
    setClassId("");
    setSectionId("");
    setGender("ALL");
    setRteFilter("ALL");
    setStatus(StudentStatus.ACTIVE);
  }

  function saveFilters() {
    try {
      window.localStorage.setItem(
        filterKey,
        JSON.stringify({ status, gender, rteFilter }),
      );
      setFilterMessage(
        "Status, gender and RTE filters saved. Search text and class selections are not stored.",
      );
    } catch {
      setFilterMessage("Browser storage unavailable.");
    }
  }

  function restoreFilters() {
    try {
      const raw = window.localStorage.getItem(filterKey);
      if (!raw) {
        setFilterMessage("No saved filters.");
        return;
      }
      const saved = JSON.parse(raw);
      if (
        !saved ||
        !STUDENT_STATUS_OPTIONS.some((item) => item.value === saved.status) ||
        !["ALL", "MALE", "FEMALE", "OTHER"].includes(saved.gender) ||
        !["ALL", "RTE", "NON_RTE"].includes(saved.rteFilter)
      ) {
        setFilterMessage("Saved filters are invalid.");
        return;
      }
      setStatus(saved.status);
      setGender(saved.gender);
      setRteFilter(saved.rteFilter);
      setFilterMessage(
        "Saved filters restored; search and class selections unchanged.",
      );
    } catch {
      setFilterMessage("Unable to restore filters.");
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border/80 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 sm:flex dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25">
            <UsersRound className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
              Directory results
            </p>
            <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
              {total.toLocaleString("en-IN")}
            </p>
            <p className="truncate text-[10px] capitalize text-muted-foreground">
              {statusLabel} records
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border/80 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-200/70 sm:flex dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/25">
            <UserRound className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
              Active roster · current year
            </p>
            <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
              {summary
                ? `${summary.genderCounts.female.toLocaleString("en-IN")} / ${summary.genderCounts.male.toLocaleString("en-IN")}`
                : "—"}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {summary
                ? `Girls / Boys${summary.genderCounts.other ? ` · ${summary.genderCounts.other} other` : ""}`
                : "Current academic year"}
            </p>
          </div>
        </div>

        {summary?.attendance && (
          <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border/80 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 sm:flex dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25">
              <CalendarCheck2 className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
                Attendance · today
              </p>
              <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
                {summary.attendance.percentage}%
              </p>
              <p className="truncate text-[10px] tabular-nums text-muted-foreground">
                {summary.attendance.present.toLocaleString("en-IN")} / {summary.attendance.marked.toLocaleString("en-IN")} today
              </p>
            </div>
          </div>
        )}

        {summary?.fees && (
          <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border/80 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 sm:flex dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/25">
              <IndianRupee className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
                Fees Paid
              </p>
              <p className="mt-0.5 break-all text-base font-black tracking-tight tabular-nums text-foreground sm:text-lg">
                {formatCurrency(summary.fees.paid)}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                {summary.academicYearName ?? "Current year"}
              </p>
            </div>
          </div>
        )}

        {summary?.fees && (
          <div className="flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border/80 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 sm:flex dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25">
              <WalletCards className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
                Outstanding
              </p>
              <p className="mt-0.5 break-all text-base font-black tracking-tight tabular-nums text-foreground sm:text-lg">
                {formatCurrency(summary.fees.outstanding)}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                {summary.classes.length} class{summary.classes.length === 1 ? "" : "es"} in scope
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 rounded-lg px-2.5 text-xs"
            onClick={saveFilters}
          >
            <Bookmark className="size-3" />
            Save filters
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 rounded-lg px-2.5 text-xs"
            onClick={restoreFilters}
          >
            <RotateCcw className="size-3" />
            Restore filters
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 rounded-lg px-2.5 text-xs text-muted-foreground"
            onClick={() => {
              try {
                window.localStorage.removeItem(filterKey);
                setFilterMessage("Saved filters cleared.");
              } catch {
                setFilterMessage("Browser storage unavailable.");
              }
            }}
          >
            Forget saved
          </Button>
          {filterMessage && (
            <span role="status" className="text-xs text-muted-foreground">
              {filterMessage}
            </span>
          )}
        </div>
        <p className="hidden text-[11px] font-medium text-muted-foreground sm:block">
          Count updates live with search &amp; filters
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm"
        >
          <span>{error}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={reload}
          >
            Retry
          </Button>
        </div>
      )}

      <DataGrid
        key={`${school.slug}:${membership.id}`}
        columnControls
        viewStorageKey={`schooldb:student-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`}
        columns={
          canManageStudents
            ? studentColumns
            : studentColumns.filter((column) => column.id !== "actions")
        }
        data={students}
        loading={loading}
        page={page}
        pageSize={pageSize}
        totalItems={total}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyTitle="No students found"
        emptyDescription={
          search ||
          syllabusId ||
          branchId ||
          classId ||
          sectionId ||
          gender !== "ALL" ||
          rteFilter !== "ALL" ||
          status !== "ACTIVE"
            ? "No student records match the current search and filters."
            : "Add the first student to begin building your school directory."
        }
        emptyAction={!error && canManageStudents ? <AddStudentButton /> : undefined}
        toolbar={
          <StudentToolbar
            search={search}
            onSearch={setSearch}
            status={status}
            onStatusChange={setStatus}
            syllabusId={syllabusId}
            onSyllabusChange={setSyllabusId}
            branchId={branchId}
            onBranchChange={setBranchId}
            classId={classId}
            onClassChange={setClassId}
            sectionId={sectionId}
            onSectionChange={setSectionId}
            gender={gender}
            onGenderChange={setGender}
            rteFilter={rteFilter}
            onRteFilterChange={setRteFilter}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearFilters}
          />
        }
      />
    </div>
  );
}
