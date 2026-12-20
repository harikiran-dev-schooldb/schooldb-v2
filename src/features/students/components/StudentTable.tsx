"use client";

import { useState } from "react";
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

export function StudentTable() {
  const { membership, school } = useSchool();
  const [filterMessage, setFilterMessage] = useState("");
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
  const statusLabel = STUDENT_STATUS_OPTIONS.find(
    (option) => option.value === status,
  )?.label.toLowerCase() ?? "matching";
  const hasActiveFilters = Boolean(
    search || syllabusId || branchId || classId || sectionId ||
    gender !== "ALL" || rteFilter !== "ALL" || status !== StudentStatus.ACTIVE,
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
    try { window.localStorage.setItem(filterKey, JSON.stringify({ status, gender, rteFilter })); setFilterMessage("Status, gender and RTE filters saved. Search text and class selections are not stored."); }
    catch { setFilterMessage("Browser storage unavailable."); }
  }
  function restoreFilters() {
    try {
      const raw = window.localStorage.getItem(filterKey);
      if (!raw) { setFilterMessage("No saved filters."); return; }
      const saved = JSON.parse(raw);
      if (!saved || !STUDENT_STATUS_OPTIONS.some(item => item.value === saved.status) || !["ALL", "MALE", "FEMALE", "OTHER"].includes(saved.gender) || !["ALL", "RTE", "NON_RTE"].includes(saved.rteFilter)) { setFilterMessage("Saved filters are invalid."); return; }
      setStatus(saved.status); setGender(saved.gender); setRteFilter(saved.rteFilter);
      setFilterMessage("Saved filters restored; search and class selections unchanged.");
    } catch { setFilterMessage("Unable to restore filters."); }
  }

  const activeFilterCount = [
    Boolean(search),
    Boolean(syllabusId),
    Boolean(branchId),
    Boolean(classId),
    Boolean(sectionId),
    gender !== "ALL",
    rteFilter !== "ALL",
    status !== StudentStatus.ACTIVE,
  ].filter(Boolean).length;
  const pageStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const pageEnd = Math.min(total, page * pageSize);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border bg-card px-3.5 py-2.5 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Matching Students
          </p>
          <p className="mt-1 text-xl font-black tabular-nums tracking-tight text-foreground">
            {total.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl border bg-card px-3.5 py-2.5 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Directory View
          </p>
          <p className="mt-1 text-sm font-bold capitalize text-indigo-700 dark:text-indigo-300">
            {statusLabel} records
          </p>
        </div>
        <div className="rounded-xl border bg-card px-3.5 py-2.5 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Showing Page
          </p>
          <p className="mt-1 text-sm font-bold tabular-nums text-foreground">
            {pageStart}–{pageEnd} <span className="font-normal text-muted-foreground">of {total.toLocaleString("en-IN")}</span>
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-2.5 shadow-xs">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Active Filters
            </p>
            <p className="mt-1 text-sm font-bold tabular-nums text-foreground">
              {activeFilterCount === 0 ? "Default view" : `${activeFilterCount} applied`}
            </p>
          </div>
          {hasActiveFilters && (
            <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs text-indigo-600 hover:text-indigo-700" onClick={clearFilters}>
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg px-2.5 text-xs" onClick={saveFilters}>Save filters</Button>
          <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg px-2.5 text-xs" onClick={restoreFilters}>Restore filters</Button>
          <Button type="button" size="sm" variant="ghost" className="h-7 rounded-lg px-2.5 text-xs text-muted-foreground" onClick={() => { try { window.localStorage.removeItem(filterKey); setFilterMessage("Saved filters cleared."); } catch { setFilterMessage("Browser storage unavailable."); } }}>Forget saved</Button>
          {filterMessage && <span role="status" className="text-xs text-muted-foreground">{filterMessage}</span>}
        </div>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Count updates live with search &amp; filters
        </p>
      </div>
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"><span>{error}</span><Button type="button" size="sm" variant="outline" disabled={loading} onClick={reload}>Retry</Button></div>}
      <DataGrid
        key={`${school.slug}:${membership.id}`}
        columnControls
        viewStorageKey={`schooldb:student-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`}
        columns={canManageStudents
          ? studentColumns
          : studentColumns.filter((column) => column.id !== "actions")}
        data={students}
        loading={loading}
        page={page}
        pageSize={pageSize}
        totalItems={total}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyTitle="No students found"
        emptyDescription={
          search || syllabusId || branchId || classId || sectionId ||
          gender !== "ALL" || rteFilter !== "ALL" || status !== "ACTIVE"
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
