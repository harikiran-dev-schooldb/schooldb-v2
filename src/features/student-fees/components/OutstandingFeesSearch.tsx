"use client";

import { useState } from "react";
import { ChevronDown, Filter, Search, X } from "lucide-react";

import { ClearFiltersButton } from "@/components/common/crud";
import {
  AcademicYearSelect,
  ClassSelect,
  SectionSelect,
} from "@/components/common/select";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OutstandingStatusFilter } from "@/features/student-fees/types/outstanding-fees";

type Props = {
  value: string;
  loading?: boolean;
  onChange: (value: string) => void;
  academicYearId: string;
  installmentName: string;
  installmentOptions: string[];
  statusFilter: OutstandingStatusFilter;
  syllabusId: string;
  branchId: string;
  classId: string;
  sectionId: string;
  onAcademicYearChange: (value: string) => void;
  onInstallmentChange: (value: string, autoApply?: boolean) => void;
  onStatusFilterChange: (value: OutstandingStatusFilter) => void;
  onSyllabusChange: (value: string) => void;
  onBranchChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onSectionChange: (value: string) => void;
  onClearFilters: () => void;
  onSearch: (overrideSearch?: string) => void;
};

const STATUS_OPTIONS: Array<{ value: OutstandingStatusFilter; label: string }> = [
  { value: "ALL", label: "All pending" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "PARTIAL", label: "Partial" },
  { value: "PENDING", label: "Unpaid" },
];

export function OutstandingFeesSearch({
  value,
  loading = false,
  onChange,
  academicYearId,
  installmentName,
  installmentOptions,
  statusFilter,
  syllabusId,
  branchId,
  classId,
  sectionId,
  onAcademicYearChange,
  onInstallmentChange,
  onStatusFilterChange,
  onSyllabusChange,
  onBranchChange,
  onClassChange,
  onSectionChange,
  onClearFilters,
  onSearch,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(() => Boolean(installmentName));

  const activeFilterCount = [
    Boolean(installmentName),
    Boolean(syllabusId),
    Boolean(branchId),
    Boolean(classId),
    Boolean(sectionId),
  ].filter(Boolean).length;

  const hasActiveFilters =
    Boolean(value.trim()) || statusFilter !== "ALL" || activeFilterCount > 0;

  return (
    <div className="space-y-2.5 rounded-2xl border border-border/70 bg-card p-3.5 shadow-[0_8px_30px_rgba(15,23,42,0.045)] sm:px-5 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[200px] flex-1">
          <div className="relative w-full sm:w-80">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={value}
              placeholder="Name, admission no. or term…"
              aria-label="Search student, admission number, or term"
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSearch();
                }
              }}
              className="h-11 rounded-xl pl-10 pr-12 text-sm sm:h-9 sm:pr-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {value ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                onClick={() => {
                  onChange("");
                  onSearch("");
                }}
                className="absolute right-0 top-1/2 size-11 -translate-y-1/2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground sm:right-1 sm:size-7"
              >
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={filtersOpen}
          aria-controls="outstanding-fees-filter-panel"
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
            value={statusFilter}
            disabled={loading}
            onValueChange={(next) =>
              onStatusFilterChange(next as OutstandingStatusFilter)
            }
          >
            <SelectTrigger
              aria-label="Due status filter"
              className="h-11 rounded-xl text-xs sm:h-9"
            >
              <SelectValue placeholder="All pending" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilters ? (
          <ClearFiltersButton
            onClick={onClearFilters}
            className="h-11 text-xs sm:h-9"
          />
        ) : null}
      </div>

      {filtersOpen ? (
        <div
          id="outstanding-fees-filter-panel"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/15 bg-secondary/35 p-2.5"
        >
          <div className="w-[144px] shrink-0">
            <AcademicYearSelect
              value={academicYearId}
              onChange={onAcademicYearChange}
              disabled={loading}
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[144px] shrink-0">
            <SyllabusSelect
              value={syllabusId}
              allowAll
              disabled={loading}
              onChange={onSyllabusChange}
              triggerClassName="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
            />
          </div>

          <div className="w-[144px] shrink-0">
            <AcademicBranchSelect
              syllabusId={syllabusId}
              value={branchId}
              allowAll
              disabled={loading}
              onChange={onBranchChange}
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
              value={installmentName || "all"}
              onValueChange={(next) =>
                onInstallmentChange(next === "all" ? "" : next, true)
              }
              disabled={loading || !academicYearId}
            >
              <SelectTrigger
                aria-label="Term"
                className="h-11 w-full rounded-xl bg-card text-xs sm:h-9"
              >
                <SelectValue placeholder="All terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All terms</SelectItem>
                {installmentOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}
    </div>
  );
}
