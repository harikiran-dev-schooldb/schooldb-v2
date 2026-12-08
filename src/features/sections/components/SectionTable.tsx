"use client";

import { useSchool } from "@/contexts/school-context";
import { DataGrid } from "@/components/datagrid/DataGrid";

import { sectionColumns } from "../columns";
import { useSectionTable } from "../hooks/useSectionTable";
import { SectionToolbar } from "./SectionToolbar";

export function SectionTable() {
  const { school, membership } = useSchool();
  const viewKey = `schooldb:sections-display:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`;
  const {
    sections,
    loading,

    page,
    setPage,

    totalPages,

    search,
    setSearch,
    syllabusId,
    setSyllabusId,
    branchId,
    setBranchId,
  } = useSectionTable();

  return (
    <DataGrid key={viewKey} viewStorageKey={viewKey}
      columns={sectionColumns}
      data={sections}
      loading={loading}
      page={page}
      totalPages={totalPages}
      onPageChange={setPage}
      toolbar={
        <SectionToolbar
          search={search}
          onSearch={setSearch}
          syllabusId={syllabusId}
          branchId={branchId}
          onSyllabusChange={setSyllabusId}
          onBranchChange={setBranchId}
        />
      }
    />
  );
}
