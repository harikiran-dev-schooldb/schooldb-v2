"use client";

import { Filter } from "lucide-react";

import { DataGridSearch } from "@/components/datagrid/DataGridSearch";
import { ClearFiltersButton } from "@/components/common/crud";
import {
  AcademicBranchSelect,
  ClassSelect,
  SectionSelect,
  SyllabusSelect,
} from "@/components/common/select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StudentStatus } from "@/generated/prisma/client";

import { STUDENT_STATUS_OPTIONS } from "../constants/student-status";

type Props = {
  search: string;
  onSearch: (value: string) => void;

  status: StudentStatus;
  onStatusChange: (value: StudentStatus) => void;
  classId: string;
  onClassChange: (value: string) => void;
  sectionId: string;
  onSectionChange: (value: string) => void;
  syllabusId: string;
  onSyllabusChange: (value: string) => void;
  branchId: string;
  onBranchChange: (value: string) => void;
  gender: "ALL" | "MALE" | "FEMALE" | "OTHER";
  onGenderChange: (value: "ALL" | "MALE" | "FEMALE" | "OTHER") => void;
  rteFilter: "ALL" | "RTE" | "NON_RTE";
  onRteFilterChange: (value: "ALL" | "RTE" | "NON_RTE") => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
};

export function StudentToolbar({
  search,
  onSearch,
  status,
  onStatusChange,
  classId,
  onClassChange,
  sectionId,
  onSectionChange,
  syllabusId,
  onSyllabusChange,
  branchId,
  onBranchChange,
  gender,
  onGenderChange,
  rteFilter,
  onRteFilterChange,
  hasActiveFilters,
  onClearFilters,
}: Props) {
  return (
    <div className="space-y-2.5 border-b border-border/70 bg-card p-3.5 sm:px-5 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[240px] flex-1">
          <DataGridSearch
            placeholder="Search name, admission number or phone..."
            value={search}
            onSearch={onSearch}
          />
        </div>

        <div className="w-36 shrink-0">
          <Select
            value={status}
            onValueChange={(value) => onStatusChange(value as StudentStatus)}
          >
            <SelectTrigger className="h-9 rounded-xl text-xs">
              <SelectValue placeholder="Student status" />
            </SelectTrigger>

            <SelectContent>
              {STUDENT_STATUS_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilters ? (
          <ClearFiltersButton onClick={onClearFilters} />
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex shrink-0 items-center gap-1.5 pr-1 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
          <Filter className="size-3 text-indigo-600 dark:text-indigo-400" />
          Filters
        </div>

        <SyllabusSelect
          value={syllabusId}
          onChange={onSyllabusChange}
          allowAll
          triggerClassName="h-9 w-36 shrink-0 rounded-xl text-xs"
        />

        <AcademicBranchSelect
          syllabusId={syllabusId}
          value={branchId}
          onChange={onBranchChange}
          allowAll
          triggerClassName="h-9 w-36 shrink-0 rounded-xl text-xs"
        />

        <ClassSelect
          syllabusId={syllabusId}
          branchId={branchId}
          value={classId}
          onChange={onClassChange}
          allowAll
          placeholder="All Classes"
          triggerClassName="h-9 w-36 shrink-0 rounded-xl text-xs"
        />

        <SectionSelect
          classId={classId}
          value={sectionId}
          onChange={onSectionChange}
          placeholder="All Sections"
          triggerClassName="h-9 w-36 shrink-0 rounded-xl text-xs"
        />

        <div className="w-32 shrink-0">
          <Select
            value={gender}
            onValueChange={(value) =>
              onGenderChange(value as "ALL" | "MALE" | "FEMALE" | "OTHER")
            }
          >
            <SelectTrigger className="h-9 rounded-xl text-xs">
              <SelectValue placeholder="All genders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All genders</SelectItem>
              <SelectItem value="MALE">Male</SelectItem>
              <SelectItem value="FEMALE">Female</SelectItem>
              <SelectItem value="OTHER">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-40 shrink-0">
          <Select
            value={rteFilter}
            onValueChange={(value) =>
              onRteFilterChange(value as "ALL" | "RTE" | "NON_RTE")
            }
          >
            <SelectTrigger aria-label="RTE filter" className="h-9 rounded-xl text-xs">
              <SelectValue placeholder="RTE status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All RTE statuses</SelectItem>
              <SelectItem value="RTE">RTE</SelectItem>
              <SelectItem value="NON_RTE">Non-RTE</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
