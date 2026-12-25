"use client";

import { useState } from "react";
import {
  AcademicYearSelect,
  ClassSelect,
  SectionSelect,
} from "@/components/common/select";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";

type Props = {
  academicYearId: string;
  classId: string;
  sectionId: string;

  onAcademicYearChange: (value: string) => void;

  onClassChange: (value: string) => void;

  onSectionChange: (value: string) => void;
};

export function TimetableFilters({
  academicYearId,
  classId,
  sectionId,
  onAcademicYearChange,
  onClassChange,
  onSectionChange,
}: Props) {
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <AcademicYearSelect
        value={academicYearId}
        onChange={(value) => {
          setSyllabusId("");
          setBranchId("");
          onAcademicYearChange(value);
        }}
      />

      <SyllabusSelect
        value={syllabusId}
        allowAll
        onChange={(value) => {
          setSyllabusId(value);
          setBranchId("");
          onClassChange("");
          onSectionChange("");
        }}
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
      />

      <ClassSelect
        syllabusId={syllabusId}
        branchId={branchId}
        value={classId}
        onChange={onClassChange}
      />

      <SectionSelect
        classId={classId}
        value={sectionId}
        onChange={onSectionChange}
      />
    </div>
  );
}
