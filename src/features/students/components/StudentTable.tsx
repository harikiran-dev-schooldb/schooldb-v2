"use client";

import { useEffect, useState } from "react";
import {
  CalendarCheck2,
  IndianRupee,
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
  const [summary, setSummary] = useState<DirectorySummary | null>(null);
  const canManageStudents = hasModuleAccess(membership, "STUDENTS", "MANAGE");
  const {
    students,
    sorting,
    setSorting,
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

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <div className="premium-card flex min-w-0 flex-col justify-center gap-1 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/15 sm:flex">
            <UsersRound className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Directory results
            </p>
            <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
              {total.toLocaleString("en-IN")}
            </p>
            <p className="truncate text-[11px] capitalize text-muted-foreground">
              {statusLabel} records
            </p>
          </div>
        </div>

        <div className="premium-card flex min-w-0 flex-col justify-center gap-1 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary sm:flex">
            <UserRound className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Active roster · year
            </p>
            <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
              {summary
                ? `${summary.genderCounts.female.toLocaleString("en-IN")} / ${summary.genderCounts.male.toLocaleString("en-IN")}`
                : "—"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {summary
                ? `Girls / Boys${summary.genderCounts.other ? ` · ${summary.genderCounts.other} other` : ""}`
                : "Current academic year"}
            </p>
          </div>
        </div>

        {summary?.attendance && (
          <div className="premium-card flex min-w-0 flex-col justify-center gap-1 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-500/20 sm:flex dark:text-emerald-300">
              <CalendarCheck2 className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Attendance · today
              </p>
              <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums text-foreground">
                {summary.attendance.marked > 0 ? `${summary.attendance.percentage}%` : "—"}
              </p>
              <p className="truncate text-[11px] tabular-nums text-muted-foreground">
                {summary.attendance.marked > 0
                  ? `${summary.attendance.present.toLocaleString("en-IN")} / ${summary.attendance.marked.toLocaleString("en-IN")} today`
                  : "Not marked today"}
              </p>
            </div>
          </div>
        )}

        {summary?.fees && (
          <div className="premium-card flex min-w-0 flex-col justify-center gap-1 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 sm:flex dark:text-emerald-300">
              <IndianRupee className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Fees Paid
              </p>
              <p className="mt-0.5 break-all text-base font-black tracking-tight tabular-nums text-foreground sm:text-lg">
                {formatCurrency(summary.fees.paid)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {summary.academicYearName ?? "Current year"}
              </p>
            </div>
          </div>
        )}

        {summary?.fees && (
          <div className="premium-card flex min-w-0 flex-col justify-center gap-1 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-500/20 sm:flex dark:text-rose-300">
              <WalletCards className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Outstanding
              </p>
              <p className="mt-0.5 break-all text-base font-black tracking-tight tabular-nums text-foreground sm:text-lg">
                {formatCurrency(summary.fees.outstanding)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {summary.classes.length} class{summary.classes.length === 1 ? "" : "es"} in scope
              </p>
            </div>
          </div>
        )}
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
        initialHiddenColumns={["rollNo", "dob", "gender", "bloodGroup", "isRte"]}
        autoHideEmptyColumns={["fatherName", "phone"]}
        columns={
          canManageStudents
            ? studentColumns
            : studentColumns.filter((column) => column.id !== "actions")
        }
        data={students}
        sorting={sorting}
        onSortingChange={setSorting}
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
