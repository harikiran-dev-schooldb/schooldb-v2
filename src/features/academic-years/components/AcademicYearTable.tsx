"use client";

import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { academicYearColumns } from "../columns";

import { useAcademicYearTable } from "../hooks/useAcademicYearTable";

import { AcademicYearToolbar } from "./AcademicYearToolbar";

export function AcademicYearTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:academic-years-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    academicYears,
    loading,

    page,
    setPage,

    totalPages,

    search,
    setSearch,
  } = useAcademicYearTable();

  return (
    <DataGrid key={viewKey} viewStorageKey={viewKey}
      columns={academicYearColumns}
      data={academicYears}
      loading={loading}
      page={page}
      totalPages={totalPages}
      onPageChange={setPage}
      toolbar={<AcademicYearToolbar search={search} onSearch={setSearch} />}
    />
  );
}
