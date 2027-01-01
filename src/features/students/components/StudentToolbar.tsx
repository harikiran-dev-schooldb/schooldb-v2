"use client";

import { useState } from "react";
import { ChevronDown, Filter } from "lucide-react";

import { DataGridSearch } from "@/components/datagrid/DataGridSearch";
import { ClearFiltersButton } from "@/components/common/crud";
import {
  AcademicBranchSelect,
  ClassSelect,
  SectionSelect,
  SyllabusSelect,
} from "@/components/common/select";
import { Button } from "@/components/ui/button";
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
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount = [
    syllabusId && syllabusId !== "ALL",
    branchId && branchId !== "ALL",
    classId && classId !== "ALL",
    sectionId && sectionId !== "ALL",
    gender !== "ALL",
    rteFilter !== "ALL",
  ].filter(Boolean).length;

  return (
    <div className="space-y-2.5 border-b border-border/70 bg-card p-3.5 sm:px-5 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[200px] flex-1">
          <DataGridSearch
            placeholder="Name, admission no. or full phone…"
            value={search}
            onSearch={onSearch}
          />
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={filtersOpen}
          aria-controls="student-filter-panel"
          onClick={() => setFiltersOpen((open) => !open)}
          className={`h-11 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold sm:h-9 ${
            filtersOpen || activeFilterCount > 0
              ? "border-primary/35 bg-secondary/65 text-primary hover:bg-secondary"
              : "bg-card text-foreground"
          }`}
        >
          <Filter className="size-3.5 text-primary" />
          <span>Filters</span>
          {activeFilterCount > 0 ? (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-primary-foreground">
              {activeFilterCount}
            </span>
          ) : null}
          <ChevronDown
            className={`size-3.5 text-muted-foreground transition-transform ${
              filtersOpen ? "rotate-180" : ""
            }`}
          />
        </Button>

        <div className="w-36 shrink-0 sm:w-40">
          <Select
            value={status}
            onValueChange={(value) => onStatusChange(value as StudentStatus)}
          >
            <SelectTrigger
              aria-label="Student status"
              className="h-11 rounded-xl text-xs sm:h-9"
            >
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

      {filtersOpen ? (
        <div
          id="student-filter-panel"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/15 bg-secondary/35 p-2.5"
        >
          <div className="w-[144px] shrink-0">
            <SyllabusSelect
              value={syllabusId}
              onChange={onSyllabusChange}
              allowAll
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[144px] shrink-0">
            <AcademicBranchSelect
              syllabusId={syllabusId}
              value={branchId}
              onChange={onBranchChange}
              allowAll
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[136px] shrink-0">
            <ClassSelect
              syllabusId={syllabusId}
              branchId={branchId}
              value={classId}
              onChange={onClassChange}
              allowAll
              placeholder="All Classes"
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[136px] shrink-0">
            <SectionSelect
              classId={classId}
              value={sectionId}
              onChange={onSectionChange}
              placeholder="All Sections"
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[144px] shrink-0">
            <Select
              value={gender}
              onValueChange={(value) =>
                onGenderChange(value as "ALL" | "MALE" | "FEMALE" | "OTHER")
              }
            >
              <SelectTrigger
                aria-label="Gender filter"
                className="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
              >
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

          <div className="w-[172px] shrink-0">
            <Select
              value={rteFilter}
              onValueChange={(value) =>
                onRteFilterChange(value as "ALL" | "RTE" | "NON_RTE")
              }
            >
              <SelectTrigger
                aria-label="RTE filter"
                className="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
              >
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
      ) : null}
    </div>
  );
}
