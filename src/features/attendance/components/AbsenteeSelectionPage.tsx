"use client";

import Link from "next/link";
import { ArrowLeft, ClipboardCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/school-context";
import { BulkAbsenteeMarker } from "./BulkAbsenteeMarker";

type AttendanceMode = "ONCE_DAILY" | "MORNING_AFTERNOON" | "EVERY_PERIOD";
type Scope = "SCHOOL" | "SYLLABUS" | "BRANCH" | "CLASS" | "SECTION";

type Props = {
  academicYearId: string;
  attendanceDate: string;
  attendanceMode: AttendanceMode;
  scope: Scope;
  syllabusId: string;
  branchId: string;
  classId: string;
  sectionId: string;
  academicPathLabel: string;
};

export function AbsenteeSelectionPage(props: Props) {
  const { school } = useSchool();

  return (
    <div className="w-full space-y-5 pb-12">
      <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card px-5 py-5 shadow-xs ring-1 ring-rose-500/15 dark:ring-rose-400/20 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
            <ClipboardCheck className="size-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wider text-rose-600 uppercase dark:text-rose-400">
              Prepared attendance draft
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground">
              Select absentees
            </h1>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Everyone is currently present. Select exceptions, review them, and
              finalize the draft.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="w-fit rounded-xl">
          <Link href={`/${school.slug}/attendance`}>
            <ArrowLeft className="size-4" />
            Back to attendance setup
          </Link>
        </Button>
      </div>

      <BulkAbsenteeMarker {...props} prepared />
    </div>
  );
}
