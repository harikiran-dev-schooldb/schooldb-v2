"use client";

import type { ReactNode } from "react";
import {
  CalendarDays,
  GraduationCap,
  Hash,
  Mail,
  Phone,
  Shield,
} from "lucide-react";

type StudentProfileHeaderData = {
  fullName: string | null;
  admissionNo: string;
  archivedAdmissionNo?: string | null;
  admissionNumberReused?: boolean;
  imageUrl?: string | null;
  phone?: string | null;
  email?: string | null;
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
        pill: "border-info/25 bg-info/5 text-info dark:border-info/60 dark:bg-info/9 dark:text-info",
        dot: "bg-info",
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
    <section className="premium-card relative overflow-hidden rounded-2xl border border-primary/20">
      {/* Single-hue cobalt optical top accent bar */}
      <div className="h-[3px] w-full bg-gradient-to-r from-primary via-primary to-primary dark:from-primary dark:via-primary dark:to-primary" />

      {/* Primary Profile Content with fine architectural dot grid */}
      <div className="relative flex flex-col gap-4 bg-[radial-gradient(color-mix(in_oklab,var(--primary)_10%,transparent)_1px,transparent_1px),linear-gradient(125deg,color-mix(in_oklab,var(--secondary)_52%,var(--card))_0%,var(--card)_62%)] [background-size:16px_16px,100%_100%] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div className="relative shrink-0">
            {student.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.imageUrl}
                alt={student.fullName || "Student"}
                className="size-15 rounded-2xl object-cover shadow-[0_6px_18px_-6px_rgb(11_18_32/0.25)] ring-2 ring-card ring-offset-2 ring-offset-primary/25 sm:size-18"
              />
            ) : (
              <div className="flex size-15 items-center justify-center rounded-2xl bg-gradient-to-b from-primary to-primary text-lg font-bold tracking-tight text-primary-foreground shadow-[0_8px_20px_-6px_color-mix(in_srgb,var(--primary)_50%,transparent),inset_0_1px_0_rgb(255_255_255/0.28)] ring-2 ring-card ring-offset-2 ring-offset-primary/20 dark:from-primary dark:to-primary dark:text-primary-foreground sm:size-18 sm:text-xl">
                {initials}
              </div>
            )}
            <span
              title={student.status.replaceAll("_", " ")}
              className="absolute -bottom-1 -right-1 flex size-4.5 items-center justify-center rounded-full bg-card shadow-xs ring-1 ring-border"
            >
              <span className={`size-2.5 rounded-full ${statusStyle.dot}`} />
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-border/90 bg-card/90 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-foreground/80 shadow-[inset_0_1px_0_rgb(255_255_255/0.75)] dark:shadow-none">
                {admissionDisplay}
                {admissionSuffix}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] dark:shadow-none ${statusStyle.pill}`}
              >
                <span className={`size-1.5 rounded-full ${statusStyle.dot}`} />
                {student.status.replaceAll("_", " ")}
              </span>
            </div>

            <h1 className="truncate text-xl font-bold tracking-[-0.025em] text-foreground sm:text-2xl">
              {student.fullName || "Student name not provided"}
            </h1>

            {student.phone || student.email ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 print:hidden">
                {student.phone ? (
                  <a
                    href={`tel:${student.phone}`}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-primary"
                  >
                    <Phone className="size-3 text-primary" />
                    <span className="tabular-nums">{student.phone}</span>
                  </a>
                ) : null}
                {student.email ? (
                  <a
                    href={`mailto:${student.email}`}
                    className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-primary"
                  >
                    <Mail className="size-3 shrink-0 text-primary" />
                    <span className="truncate">{student.email}</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0 print:hidden">
            {actions}
          </div>
        ) : null}
      </div>

      {/* Compact Quick-Stats Ribbon */}
      <div className="relative grid grid-cols-2 divide-y divide-border/70 border-t border-border/80 bg-muted/20 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none">
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Class &amp; Section
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {classLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none">
            <Hash className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Roll Number
            </p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">
              {enrollment?.rollNo ?? "Not assigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div
            className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none"
            style={
              house?.color
                ? { backgroundColor: `${house.color}1A`, color: house.color }
                : undefined
            }
          >
            {house?.iconUrl ? (
              <HouseIcon src={house.iconUrl} />
            ) : (
              <Shield className="size-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              School House
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {house ? house.name : "Unassigned"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none">
            <CalendarDays className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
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
