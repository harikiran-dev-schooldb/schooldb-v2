"use client";

import type { ReactNode } from "react";
import { CalendarDays, GraduationCap, Hash, Shield } from "lucide-react";

type StudentProfileHeaderData = {
  fullName: string | null;
  admissionNo: string;
  archivedAdmissionNo?: string | null;
  admissionNumberReused?: boolean;
  imageUrl?: string | null;
  status: string;
  enrollments: {
    rollNo?: string | null;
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

function getInitials(name: string | null) {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function statusMeta(status: string) {
  switch (status) {
    case "ACTIVE":
      return {
        pill: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
        dot: "bg-emerald-500",
      };
    case "ALUMNI":
      return {
        pill: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300",
        dot: "bg-sky-500",
      };
    case "TC_ISSUED":
    case "INACTIVE":
      return {
        pill: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
        dot: "bg-amber-500",
      };
    default:
      return {
        pill: "border-border bg-muted text-muted-foreground",
        dot: "bg-muted-foreground",
      };
  }
}

export function StudentProfileHeader({ student, actions }: Props) {
  const initials = getInitials(student.fullName);
  const enrollment = student.enrollments[0];
  const house = enrollment?.houseAssignment?.house ?? null;
  const statusStyle = statusMeta(student.status);
  const admissionDisplay = student.archivedAdmissionNo ?? student.admissionNo;
  const admissionSuffix = student.archivedAdmissionNo
    ? " (released)"
    : student.admissionNumberReused
      ? " (reassigned)"
      : "";

  const classLabel = enrollment?.class
    ? `${enrollment.class.name}${enrollment.section ? ` · ${enrollment.section.name}` : ""}`
    : "Unassigned";

  return (
    <section className="relative overflow-hidden rounded-3xl border bg-card shadow-sm">
      {/* Subtle luminous top accent bar & soft light-native ambient tint */}
      <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-sky-500" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-indigo-500/[0.07] blur-3xl dark:bg-indigo-500/15"
      />

      {/* Primary Hero Content */}
      <div className="relative flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <div className="relative shrink-0">
            {student.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.imageUrl}
                alt={student.fullName || "Student"}
                className="size-16 rounded-2xl object-cover shadow-md ring-2 ring-indigo-500/15 sm:size-20"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold tracking-tight text-white shadow-md shadow-indigo-500/20 ring-4 ring-indigo-500/10 sm:size-20 sm:text-2xl">
                {initials}
              </div>
            )}
            <span
              title={student.status.replaceAll("_", " ")}
              className="absolute -bottom-1 -right-1 flex size-4.5 items-center justify-center rounded-full bg-card ring-1 ring-border"
            >
              <span className={`size-2.5 rounded-full ${statusStyle.dot}`} />
            </span>
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border bg-muted/60 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground">
                {admissionDisplay}
                {admissionSuffix}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${statusStyle.pill}`}
              >
                <span className={`size-1.5 rounded-full ${statusStyle.dot}`} />
                {student.status.replaceAll("_", " ")}
              </span>
            </div>

            <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {student.fullName || "Student name not provided"}
            </h1>

            <p className="text-xs text-muted-foreground sm:text-sm">
              Student profile
              {enrollment?.academicYear
                ? ` · Academic Session ${enrollment.academicYear.name}`
                : ""}
            </p>
          </div>
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2 border-t pt-4 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0 print:hidden">
            {actions}
          </div>
        ) : null}
      </div>

      {/* Integrated Light-Native Quick-Stats Ribbon */}
      <div className="relative grid grid-cols-2 divide-y border-t bg-muted/25 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Class &amp; Section
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {classLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <Hash className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Roll Number
            </p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">
              {enrollment?.rollNo ?? "Not assigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
            {house?.iconUrl ? (
              <HouseIcon src={house.iconUrl} />
            ) : (
              <Shield
                className="size-4"
                style={{ color: house?.color || "#10b981" }}
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              School House
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {house ? house.name : "Unassigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300">
            <CalendarDays className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Academic Year
            </p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">
              {enrollment?.academicYear?.name ?? "—"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function HouseIcon({ src }: { src: string }) {
  // House emblems may use a school-managed external provider.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="size-5 rounded object-contain" />;
}
