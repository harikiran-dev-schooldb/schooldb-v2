"use client";

import { BarChart3, Filter } from "lucide-react";
import { useState } from "react";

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

import { StudentDirectorySummary } from "./StudentDirectorySummary";

type GenderFilter = "ALL" | "MALE" | "FEMALE" | "OTHER";
type RteFilter = "ALL" | "RTE" | "NON_RTE";

export function StudentClassReport() {
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [gender, setGender] = useState<GenderFilter>("ALL");
  const [rteFilter, setRteFilter] = useState<RteFilter>("ALL");

  const activeFilterCount = [
    syllabusId,
    branchId,
    classId,
    sectionId,
    gender !== "ALL",
    rteFilter !== "ALL",
  ].filter(Boolean).length;

  function clearFilters() {
    setSyllabusId("");
    setBranchId("");
    setClassId("");
    setSectionId("");
    setGender("ALL");
    setRteFilter("ALL");
  }

  return (
    <div className="space-y-4">
      <section className="premium-card overflow-hidden rounded-2xl border border-primary/20">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#1E3BB5] via-[#2E54E4] to-[#1E3BB5] dark:from-[#6F95FF] dark:via-[#8AA9FF] dark:to-[#6F95FF]" />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-muted/30 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <BarChart3 className="size-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Class-wise report filters
                </h2>
                {activeFilterCount > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-primary-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Filter className="size-3 text-primary" />
                Slice enrollment, attendance, and fee collection across classes.
              </p>
            </div>
          </div>

          {activeFilterCount > 0 ? (
            <ClearFiltersButton onClick={clearFilters} />
          ) : null}
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-6">
          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Syllabus
            </p>
            <SyllabusSelect
              value={syllabusId}
              onChange={(value) => {
                setSyllabusId(value);
                setBranchId("");
                setClassId("");
                setSectionId("");
              }}
              allowAll
              triggerClassName="h-11 w-full rounded-xl bg-background text-xs sm:h-9"
            />
          </div>

          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Branch
            </p>
            <AcademicBranchSelect
              syllabusId={syllabusId}
              value={branchId}
              onChange={(value) => {
                setBranchId(value);
                setClassId("");
                setSectionId("");
              }}
              allowAll
              triggerClassName="h-11 w-full rounded-xl bg-background text-xs sm:h-9"
            />
          </div>

          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Class
            </p>
            <ClassSelect
              syllabusId={syllabusId}
              branchId={branchId}
              value={classId}
              onChange={(value) => {
                setClassId(value);
                setSectionId("");
              }}
              allowAll
              placeholder="All Classes"
              triggerClassName="h-11 w-full rounded-xl bg-background text-xs sm:h-9"
            />
          </div>

          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Section
            </p>
            <SectionSelect
              classId={classId}
              value={sectionId}
              onChange={setSectionId}
              placeholder="All Sections"
              triggerClassName="h-11 w-full rounded-xl bg-background text-xs sm:h-9"
            />
          </div>

          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Gender
            </p>
            <Select
              value={gender}
              onValueChange={(value) => setGender(value as GenderFilter)}
            >
              <SelectTrigger className="h-11 w-full rounded-xl bg-background text-xs sm:h-9">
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

          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              RTE status
            </p>
            <Select
              value={rteFilter}
              onValueChange={(value) => setRteFilter(value as RteFilter)}
            >
              <SelectTrigger className="h-11 w-full rounded-xl bg-background text-xs sm:h-9">
                <SelectValue placeholder="RTE status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All students</SelectItem>
                <SelectItem value="RTE">RTE students</SelectItem>
                <SelectItem value="NON_RTE">Non-RTE students</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <StudentDirectorySummary
        syllabusId={syllabusId}
        branchId={branchId}
        classId={classId}
        sectionId={sectionId}
        gender={gender}
        rteFilter={rteFilter}
      />
    </div>
  );
}
