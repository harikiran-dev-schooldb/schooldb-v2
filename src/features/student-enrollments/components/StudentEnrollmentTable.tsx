"use client";

import { ArrowRight, CalendarRange, UsersRound } from "lucide-react";

import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { studentEnrollmentColumns } from "../columns";

import { useStudentEnrollmentTable } from "../hooks/useStudentEnrollmentTable";

import { StudentEnrollmentToolbar } from "./StudentEnrollmentToolbar";

export function StudentEnrollmentTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:student-enrollments-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    enrollments,
    loading,

    page,
    setPage,

    totalPages,
    planning,

    search,
    setSearch,
    syllabusId,
    setSyllabusId,
    branchId,
    setBranchId,
    classId,
    setClassId,
    sectionId,
    setSectionId,
  } = useStudentEnrollmentTable();

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
        <div className="rounded-2xl border border-primary/15 bg-primary/3 p-4 shadow-[0_10px_30px_color-mix(in_srgb,var(--primary)_5%,transparent)] dark:border-primary/20 dark:bg-primary/10 dark:shadow-[0_12px_34px_rgba(0,0,0,0.16)]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary dark:text-primary">
            <UsersRound className="size-4" /> Present students
          </div>
          <p className="mt-2 text-2xl font-black text-foreground">
            {planning.currentStudents.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Currently enrolled in {planning.currentAcademicYearName ?? "the active year"}
          </p>
        </div>

        <div className="hidden items-center justify-center px-2 text-primary md:flex">
          <ArrowRight className="size-6" />
        </div>

        <div className="rounded-2xl border border-brand-accent/15 bg-brand-accent/3 p-4 shadow-[0_10px_30px_color-mix(in_srgb,var(--brand-accent)_5%,transparent)] dark:border-brand-accent/20 dark:bg-brand-accent/10 dark:shadow-[0_12px_34px_rgba(0,0,0,0.16)]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-brand-accent dark:text-brand-accent">
            <CalendarRange className="size-4" /> Next-year plan
          </div>
          <p className="mt-2 text-lg font-black text-foreground">
            {planning.nextAcademicYearName ?? "Next year not created"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Recommended class and section are shown for every current student.
          </p>
        </div>
      </div>

      <DataGrid key={viewKey} viewStorageKey={viewKey}
        columns={studentEnrollmentColumns}
        data={enrollments}
        loading={loading}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyTitle="No present students found"
        emptyDescription="Add students to the active academic year before planning next-year enrollment."
        toolbar={
          <StudentEnrollmentToolbar
            search={search}
            onSearch={setSearch}
            syllabusId={syllabusId}
            onSyllabusChange={setSyllabusId}
            branchId={branchId}
            onBranchChange={setBranchId}
            classId={classId}
            onClassChange={setClassId}
            sectionId={sectionId}
            onSectionChange={setSectionId}
          />
        }
      />
    </div>
  );
}
