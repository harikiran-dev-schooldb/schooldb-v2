"use client";

import { useState } from "react";
import { useParams } from "next/navigation";

import { PageHeader } from "@/components/common/PageHeader";
import { ExamList } from "@/features/exams/components/ExamList";
import { CreateExamDialog } from "@/features/exams/components/CreateExamDialog";
import { AcademicYearSelect } from "@/components/common/select";
import { useSchool } from "@/contexts/school-context";
import { hasModuleAccess } from "@/lib/staff-permissions";

export default function ExamsPage() {
  const params = useParams<{ schoolSlug: string }>();
  const { membership } = useSchool();
  const canManageExams = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)
    && hasModuleAccess(membership, "LEARNING", "MANAGE");

  const schoolSlug = params.schoolSlug;

  const [academicYearId, setAcademicYearId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  function handleSuccess() {
    setRefreshKey((current) => current + 1);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Exams"
        description={canManageExams
          ? "Plan examinations, schedules, marks and results."
          : "Review examination schedules and enter permitted results."}
        action={canManageExams ? (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_8px_20px_color-mix(in_srgb,var(--brand-accent)_18%,transparent)] transition-all hover:bg-primary/90 hover:shadow-[0_10px_25px_color-mix(in_srgb,var(--brand-accent)_24%,transparent)] active:scale-[0.98]"
          >
            <span className="text-base">+</span>
            Create Exam
          </button>
        ) : undefined}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:w-64">
          <p className="text-sm font-medium">Academic year</p>
          <AcademicYearSelect value={academicYearId} onChange={setAcademicYearId} />
        </div>
        <p className="pb-2 text-xs text-muted-foreground">Active academic year selected by default.</p>
      </div>
      {academicYearId ? <ExamList
        key={`${schoolSlug}:${academicYearId}:${refreshKey}`}
        academicYearId={academicYearId}
        schoolSlug={schoolSlug}
        onCreate={canManageExams ? () => setCreateOpen(true) : undefined}
      /> : <p className="rounded-xl border p-4 text-sm text-muted-foreground">Select an academic year to view examinations.</p>}

      {canManageExams ? (
        <CreateExamDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSuccess={handleSuccess}
        />
      ) : null}
    </div>
  );
}
