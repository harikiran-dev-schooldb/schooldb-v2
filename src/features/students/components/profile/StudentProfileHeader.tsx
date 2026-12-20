"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";

type StudentProfileHeaderData = {
  fullName: string | null;
  admissionNo: string;
  archivedAdmissionNo?: string | null;
  admissionNumberReused?: boolean;
  status: string;
  enrollments: {
    class?: { name: string };
    section?: { name: string };
    academicYear?: { name: string };
    houseAssignment: {
      house: { name: string; color: string | null; iconUrl: string | null };
    } | null;
  }[];
};

type Props = {
  student: StudentProfileHeaderData;
  actions?: ReactNode;
};

export function StudentProfileHeader({ student, actions }: Props) {
  const initial = student.fullName?.charAt(0).toUpperCase() || "?";
  const enrollment = student.enrollments[0];
  const house = enrollment?.houseAssignment?.house ?? null;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-xl font-bold text-indigo-700 ring-1 ring-indigo-100 sm:size-16 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/20">
          {initial}
        </div>

        <div className="min-w-0 space-y-1.5">
          <h2 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
            {student.fullName || "Student name not provided"}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              Admission No:{" "}
              {student.archivedAdmissionNo ?? student.admissionNo}
              {student.archivedAdmissionNo
                ? " (released)"
                : student.admissionNumberReused
                  ? " (reassigned)"
                  : ""}
            </span>
            <span>·</span>
            {house ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                {house.iconUrl ? (
                  <HouseIcon src={house.iconUrl} />
                ) : (
                  <Shield
                    className="size-4"
                    style={{ color: house.color || "#64748b" }}
                  />
                )}
                {house.name}
              </span>
            ) : (
              <span>—</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={
                student.status === "ACTIVE"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : ""
              }
            >
              {student.status.replaceAll("_", " ")}
            </Badge>
            {enrollment?.class && (
              <Badge variant="secondary">
                {enrollment.class.name}
                {enrollment.section ? " · " + enrollment.section.name : ""}
              </Badge>
            )}
            {enrollment?.academicYear && (
              <span className="text-xs text-muted-foreground">
                Latest listed enrollment · {enrollment.academicYear.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0 print:hidden">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

function HouseIcon({ src }: { src: string }) {
  // House emblems may use a school-managed external provider.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="size-6 rounded object-contain" />;
}
