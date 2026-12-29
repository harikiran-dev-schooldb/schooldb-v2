"use client";

import Link from "next/link";
import { useState } from "react";

import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { ClassSelect } from "@/components/common/select/ClassSelect";

type SectionOption = { id: string; name: string; classId: string };

type Props = {
  schoolSlug: string;
  selectedType: string;
  initialSyllabusId?: string;
  initialBranchId?: string;
  initialClassId?: string;
  initialSectionId?: string;
  initialFrom?: string;
  initialTo?: string;
  sections: SectionOption[];
};

export function LeaveRequestFilters({
  schoolSlug,
  selectedType,
  initialSyllabusId = "",
  initialBranchId = "",
  initialClassId = "",
  initialSectionId = "",
  initialFrom = "",
  initialTo = "",
  sections,
}: Props) {
  const [syllabusId, setSyllabusId] = useState(initialSyllabusId);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [classId, setClassId] = useState(initialClassId);
  const [sectionId, setSectionId] = useState(initialSectionId);

  const availableSections = classId
    ? sections.filter((section) => section.classId === classId)
    : sections;

  return (
    <form className="mt-3 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      {selectedType !== "ALL" && <input type="hidden" name="type" value={selectedType} />}
      {syllabusId && <input type="hidden" name="syllabusId" value={syllabusId} />}
      {branchId && <input type="hidden" name="branchId" value={branchId} />}
      {classId && <input type="hidden" name="classId" value={classId} />}

      <div className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        <span>Syllabus</span>
        <SyllabusSelect
          value={syllabusId}
          allowAll
          triggerClassName="h-10"
          onChange={(val) => {
            setSyllabusId(val ?? "");
            setBranchId("");
            setClassId("");
            setSectionId("");
          }}
        />
      </div>

      <div className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        <span>Branch</span>
        <AcademicBranchSelect
          syllabusId={syllabusId || undefined}
          value={branchId}
          allowAll
          triggerClassName="h-10"
          onChange={(val) => {
            setBranchId(val ?? "");
            setClassId("");
            setSectionId("");
          }}
        />
      </div>

      <div className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        <span>Class</span>
        <ClassSelect
          syllabusId={syllabusId || undefined}
          branchId={branchId || undefined}
          value={classId}
          allowAll
          triggerClassName="h-10"
          onChange={(val) => {
            setClassId(val ?? "");
            setSectionId("");
          }}
        />
      </div>

      <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        Section
        <select
          name="sectionId"
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          className="h-10 rounded-xl border border-input bg-card pl-3 pr-9 text-sm font-medium text-foreground"
        >
          <option value="">All sections</option>
          {availableSections.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        From date
        <input
          name="from"
          type="date"
          defaultValue={initialFrom}
          className="h-10 rounded-xl border border-input bg-card pl-3 pr-9 text-sm font-medium text-foreground"
        />
      </label>

      <label className="grid gap-1.5 text-xs font-bold text-muted-foreground">
        To date
        <input
          name="to"
          type="date"
          defaultValue={initialTo}
          className="h-10 rounded-xl border border-input bg-card pl-3 pr-9 text-sm font-medium text-foreground"
        />
      </label>

      <div className="flex items-end justify-start gap-2 sm:col-span-2 lg:justify-end">
        <button
          type="submit"
          className="h-10 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-xs transition hover:bg-primary/90"
        >
          Apply
        </button>
        <Link
          href={
            selectedType === "ALL"
              ? `/${schoolSlug}/leave-requests`
              : `/${schoolSlug}/leave-requests?type=${selectedType}`
          }
          className="flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
        >
          Clear
        </Link>
      </div>
    </form>
  );
}
