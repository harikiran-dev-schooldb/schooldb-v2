"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Filter, RotateCcw } from "lucide-react";

import { AcademicYearSelect } from "@/components/common/select/AcademicYearSelect";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClassSelect } from "@/components/common/select/ClassSelect";
import { SectionSelect } from "@/components/common/select/SectionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  schoolSlug: string;
  routePath?: "reports" | "management-analytics";
  view?: "standard";
  initial: {
    academicYearId: string;
    syllabusId: string;
    branchId: string;
    classId: string;
    sectionId: string;
    from: string;
    to: string;
  };
};

export function ReportsFilters({
  schoolSlug,
  routePath = "reports",
  initial,
  view,
}: Props) {
  const router = useRouter();
  const [academicYearId, setAcademicYearId] = useState(initial.academicYearId);
  const [syllabusId, setSyllabusId] = useState(initial.syllabusId);
  const [branchId, setBranchId] = useState(initial.branchId);
  const [classId, setClassId] = useState(initial.classId);
  const [sectionId, setSectionId] = useState(initial.sectionId);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const invalidDateRange = Boolean(from && to && from > to);

  const query = useMemo(() => {
    const params = new URLSearchParams({ academicYearId, from, to });
    if (syllabusId) params.set("syllabusId", syllabusId);
    if (branchId) params.set("branchId", branchId);
    if (classId) params.set("classId", classId);
    if (sectionId) params.set("sectionId", sectionId);
    if (view) params.set("view", view);
    return params.toString();
  }, [academicYearId, syllabusId, branchId, classId, sectionId, from, to, view]);

  function applyFilters() {
    if (!academicYearId || !from || !to || invalidDateRange) return;
    router.push(`/${schoolSlug}/${routePath}?${query}`);
  }

  function resetFilters() {
    setSyllabusId("");
    setBranchId("");
    router.push(`/${schoolSlug}/${routePath}${view ? `?view=${view}` : ""}`);
  }

  return (
    <section className="premium-card rounded-2xl bg-card p-4 shadow-xs print:hidden sm:px-5 sm:py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Filter className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold tracking-tight">Report scope</h2>
            <p className="text-[11px] text-muted-foreground">
              Every standard export below follows this academic scope and date range.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-xl px-3 text-xs font-semibold"
          onClick={resetFilters}
        >
          <RotateCcw className="size-3.5" />
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[repeat(7,minmax(0,1fr))_auto]">
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          Academic year
          <AcademicYearSelect
            value={academicYearId}
            triggerClassName="h-10 rounded-xl bg-card text-xs sm:h-9"
            onChange={(value) => {
              setAcademicYearId(value);
              setSyllabusId("");
              setBranchId("");
              setClassId("");
              setSectionId("");

              router.push(
                `/${schoolSlug}/${routePath}?academicYearId=${encodeURIComponent(value)}${view ? `&view=${view}` : ""}`,
              );
            }}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          Syllabus
          <SyllabusSelect
            value={syllabusId}
            allowAll
            triggerClassName="h-10 rounded-xl bg-card text-xs sm:h-9"
            onChange={(value) => {
              setSyllabusId(value);
              setBranchId("");
              setClassId("");
              setSectionId("");
            }}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          Branch
          <AcademicBranchSelect
            syllabusId={syllabusId}
            value={branchId}
            allowAll
            triggerClassName="h-10 rounded-xl bg-card text-xs sm:h-9"
            onChange={(value) => {
              setBranchId(value);
              setClassId("");
              setSectionId("");
            }}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          Class
          <ClassSelect
            syllabusId={syllabusId}
            branchId={branchId}
            value={classId}
            allowAll
            triggerClassName="h-10 rounded-xl bg-card text-xs sm:h-9"
            placeholder="All Classes"
            onChange={(value) => {
              setClassId(value);
              setSectionId("");
            }}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          Section
          <SectionSelect
            classId={classId}
            value={sectionId}
            allowAll
            triggerClassName="h-10 rounded-xl bg-card text-xs sm:h-9"
            placeholder="All Sections"
            onChange={setSectionId}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          From
          <Input
            type="date"
            className="h-10 rounded-xl bg-card px-2.5 text-xs sm:h-9"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-[11px] font-semibold text-muted-foreground">
          To
          <Input
            type="date"
            className="h-10 rounded-xl bg-card px-2.5 text-xs sm:h-9"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <div className="flex items-end">
          <Button
            className="h-10 w-full rounded-xl bg-gradient-to-b from-primary to-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm hover:from-primary/90 hover:to-primary/90 sm:h-9 xl:w-auto"
            onClick={applyFilters}
            disabled={!academicYearId || !from || !to || invalidDateRange}
          >
            Apply
          </Button>
        </div>
      </div>
      {invalidDateRange && (
        <p className="mt-2 text-xs text-destructive">
          From date must be on or before To date.
        </p>
      )}
    </section>
  );
}
