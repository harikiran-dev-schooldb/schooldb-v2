"use client";

import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { feePlanColumns } from "../fee-plan-columns";

import { useFeePlanTable } from "./hooks/useFeePlanTable";
import { FeePlanToolbar } from "./FeePlanToolbar";

export function FeePlanTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:fee-plans-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    feePlans,
    loading,
    search,
    setSearch,
    academicYearId,
    setAcademicYearId,
    academicYearOptions,
    syllabusId,
    setSyllabusId,
    branchId,
    setBranchId,
    classId,
    setClassId,
    classOptions,
    frequency,
    setFrequency,
    status,
    setStatus,
    clearFilters,
    hasActiveFilters,
  } = useFeePlanTable();

  return (
    <DataGrid
      key={viewKey}
      columnControls
      columns={feePlanColumns}
      data={feePlans}
      loading={loading}
      toolbar={
        <FeePlanToolbar
          search={search}
          onSearch={setSearch}
          academicYearId={academicYearId}
          onAcademicYearChange={setAcademicYearId}
          academicYearOptions={academicYearOptions}
          syllabusId={syllabusId}
          onSyllabusChange={setSyllabusId}
          branchId={branchId}
          onBranchChange={setBranchId}
          classId={classId}
          onClassChange={setClassId}
          classOptions={classOptions}
          frequency={frequency}
          onFrequencyChange={setFrequency}
          status={status}
          onStatusChange={setStatus}
          onClearFilters={clearFilters}
          hasActiveFilters={hasActiveFilters}
        />
      }
    />
  );
}
