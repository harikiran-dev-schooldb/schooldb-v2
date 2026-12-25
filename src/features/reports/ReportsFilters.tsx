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
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [classId, setClassId] = useState(initial.classId);
  const [sectionId, setSectionId] = useState(initial.sectionId);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const invalidDateRange = Boolean(from && to && from > to);

  const query = useMemo(() => {
    const params = new URLSearchParams({ academicYearId, from, to });
    if (classId) params.set("classId", classId);
    if (sectionId) params.set("sectionId", sectionId);
    if (view) params.set("view", view);
    return params.toString();
  }, [academicYearId, classId, sectionId, from, to, view]);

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
    <section className="print:hidden rounded-2xl border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Filter className="size-4 text-primary" />
          <div>
            <h2 className="font-bold">Report filters</h2>
            <p className="text-xs text-muted-foreground">
              Every download below follows this scope.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={resetFilters}>
          <RotateCcw className="size-3.5" />
          Reset
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Academic year
          <AcademicYearSelect
            value={academicYearId}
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
        <label className="grid gap-1.5 text-sm font-medium">
          Syllabus
          <SyllabusSelect
            value={syllabusId}
            allowAll
            triggerClassName="h-10"
            onChange={(value) => {
              setSyllabusId(value);
              setBranchId("");
              setClassId("");
              setSectionId("");
            }}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Branch
          <AcademicBranchSelect
            syllabusId={syllabusId}
            value={branchId}
            allowAll
            triggerClassName="h-10"
            onChange={(value) => {
              setBranchId(value);
              setClassId("");
              setSectionId("");
            }}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Class
          <ClassSelect
            syllabusId={syllabusId}
            branchId={branchId}
            value={classId}
            allowAll
            triggerClassName="h-10"
            placeholder="All Classes"
            onChange={(value) => {
              setClassId(value);
              setSectionId("");
            }}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Section
          <SectionSelect
            classId={classId}
            value={sectionId}
            allowAll
            triggerClassName="h-10"
            placeholder="All Sections"
            onChange={setSectionId}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          From
          <Input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          To
          <Input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <div className="flex items-end">
          <Button
            className="h-10 w-full xl:w-auto"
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
