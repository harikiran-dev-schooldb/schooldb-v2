"use client";

import { useState } from "react";
import { DataGridSearch } from "@/components/datagrid/DataGridSearch";
import { ClassSelect, SectionSelect } from "@/components/common/select";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClearFiltersButton } from "@/components/common/crud";

type Props = {
  search: string;
  onSearch: (value: string) => void;
  classId: string;
  onClassChange: (value: string) => void;
  sectionId: string;
  onSectionChange: (value: string) => void;
};

export function StudentEnrollmentToolbar({
  search,
  onSearch,
  classId,
  onClassChange,
  sectionId,
  onSectionChange,
}: Props) {
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");

  return (
    <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
      <DataGridSearch
        value={search}
        placeholder="Search present students..."
        onSearch={onSearch}
      />

      <div className="flex flex-wrap items-center gap-2">
        <SyllabusSelect
          value={syllabusId}
          allowAll
          onChange={(value) => {
            setSyllabusId(value);
            setBranchId("");
            onClassChange("");
            onSectionChange("");
          }}
          triggerClassName="h-10 min-w-36 rounded-xl"
        />
        <AcademicBranchSelect
          syllabusId={syllabusId}
          value={branchId}
          allowAll
          onChange={(value) => {
            setBranchId(value);
            onClassChange("");
            onSectionChange("");
          }}
          triggerClassName="h-10 min-w-36 rounded-xl"
        />
        <ClassSelect
          syllabusId={syllabusId}
          branchId={branchId}
          value={classId}
          onChange={onClassChange}
          allowAll
          placeholder="All Classes"
          triggerClassName="h-10 min-w-40 rounded-xl"
        />
        <SectionSelect
          classId={classId}
          value={sectionId}
          onChange={onSectionChange}
          placeholder="All Sections"
          triggerClassName="h-10 min-w-40 rounded-xl"
        />
        {search || syllabusId || branchId || classId || sectionId ? (
          <ClearFiltersButton
            onClick={() => {
              setSyllabusId("");
              setBranchId("");
              onSearch("");
              onClassChange("");
              onSectionChange("");
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
