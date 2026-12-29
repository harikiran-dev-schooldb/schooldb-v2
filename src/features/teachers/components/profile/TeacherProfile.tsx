"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BadgeIndianRupee,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileClock,
  GraduationCap,
  IdCard,
  KeyRound,
  LayoutDashboard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Send,
  ShieldCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { AcademicYearSelect } from "@/components/common/select";
import { useSchool } from "@/contexts/school-context";
import { TeacherDialog } from "../TeacherDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/self-service-format";

type Period = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  displayOrder: number;
};

type Allocation = {
  id: string;
  remarks: string | null;
  academicYear: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
  subject: { id: string; name: string };
  timetables: Array<{ id: string; day: string; period: Period }>;
};

type TeacherProfileData = {
  id: string;
  employeeId: string;
  username: string | null;
  fullName: string;
  gender: string;
  dob: string | null;
  joiningDate: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  qualification: string | null;
  designation: string | null;
  experience: number | null;
  bloodGroup: string | null;
  imageUrl: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  active: boolean;
  loginProvisioned: boolean;
  createdAt: string;
  updatedAt: string;
  studentDetailsAccess: boolean;
  feeAccess: boolean;
  resultAccess: boolean;
  timetableAccess: boolean;
  attendanceAccess: boolean;
  homeworkAccess: boolean;
  examAccess: boolean;
  marksEntryAccess: boolean;
  academicYear: { id: string; name: string; startDate: string; endDate: string } | null;
  allocations: Allocation[];
  classTeacherAssignments: Array<{
    id: string;
    remarks: string | null;
    academicYear: { id: string; name: string };
    class: { id: string; name: string };
    section: { id: string; name: string };
  }>;
  staffAttendances: Array<{
    id: string;
    date: string;
    status: string;
    checkIn: string | null;
    checkOut: string | null;
    source: string;
    remarks: string | null;
  }>;
  staffLeaveRequests: Array<{
    id: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    days: number | string;
    reason: string;
    status: string;
    decisionNote: string | null;
  }>;
  salaryStructures: Array<{
    id: string;
    effectiveFrom: string;
    basicSalary: number | string;
    allowances: Record<string, number>;
    deductions: Record<string, number>;
    active: boolean;
  }>;
  payrollEntries: Array<{
    id: string;
    basicSalary: number | string;
    allowanceTotal: number | string;
    deductionTotal: number | string;
    grossSalary: number | string;
    netSalary: number | string;
    paymentStatus: string;
    paymentMode: string | null;
    paymentRef: string | null;
    paidAt: string | null;
    payrollRun: { id: string; year: number; month: number; status: string };
  }>;
};

const tabs = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "details", label: "All Details", icon: IdCard },
  { value: "teaching", label: "Teaching", icon: BookOpenCheck },
  { value: "timetable", label: "Timetable", icon: CalendarDays },
  { value: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { value: "leave", label: "Leave", icon: FileClock },
  { value: "payroll", label: "Payroll", icon: BadgeIndianRupee },
  { value: "access", label: "Access", icon: KeyRound },
] as const;

const dayOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function titleCase(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "TC";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function monthKeyNow() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthsForYear(academicYear: TeacherProfileData["academicYear"]) {
  if (!academicYear) return [];
  const start = new Date(`${academicYear.startDate.slice(0, 7)}-01T00:00:00.000Z`);
  const end = new Date(`${academicYear.endDate.slice(0, 7)}-01T00:00:00.000Z`);
  const months: string[] = [];
  while (start <= end) {
    months.push(start.toISOString().slice(0, 7));
    start.setUTCMonth(start.getUTCMonth() + 1);
  }
  return months.reverse();
}

function initialMonth(academicYear: TeacherProfileData["academicYear"]) {
  const months = monthsForYear(academicYear);
  const current = monthKeyNow();
  if (months.includes(current)) return current;
  if (!months.length) return current;
  return current < (months.at(-1) ?? current) ? (months.at(-1) ?? current) : months[0];
}

function formatMonth(value: string) {
  const [year, month] = value.split("-");
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function statusPillClasses(active: boolean) {
  return active
    ? {
        pill: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300",
        dot: "bg-emerald-500",
      }
    : {
        pill: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300",
        dot: "bg-amber-500",
      };
}

function InfoTile({
  icon: Icon,
  label,
  value,
  mono = false,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  mono?: boolean;
  href?: string;
}) {
  const isEmpty = !value || value === "—";
  const content = (
    <>
      <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
          {label}
        </p>
        <p
          className={`mt-0.5 break-words text-sm font-semibold ${
            isEmpty ? "text-muted-foreground/60" : href ? "text-foreground group-hover:text-primary" : "text-foreground"
          } ${mono ? "font-mono tabular-nums" : "tabular-nums"}`}
        >
          {value || "—"}
        </p>
      </div>
    </>
  );

  if (href && !isEmpty) {
    return (
      <a
        href={href}
        className="group flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/20"
      >
        {content}
      </a>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-xs transition-colors hover:border-primary/25 hover:bg-secondary/15">
      {content}
    </div>
  );
}

function DetailItem({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  const empty = value === null || value === undefined || value === "" || value === "—";
  return (
    <div className="min-w-0 rounded-xl border border-border/80 bg-card px-3 py-2.5 shadow-xs transition-colors hover:border-primary/25 hover:bg-secondary/15">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
        {label}
      </p>
      <div
        className={`mt-0.5 break-words text-sm font-semibold ${
          empty ? "text-muted-foreground/55" : "text-foreground"
        } ${mono ? "font-mono tabular-nums" : "tabular-nums"}`}
      >
        {empty ? "—" : value}
      </div>
    </div>
  );
}

function DetailSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: React.ElementType;
  children: ReactNode;
}) {
  return (
    <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
      <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
            <Icon className="size-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-2.5 p-3.5 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
        {children}
      </CardContent>
    </Card>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-dashed bg-card">
      <div className="max-w-sm px-6 py-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
          <Icon className="size-6 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-base font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}

function TeacherProfileHeader({
  teacher,
  scheduledPeriods,
  actions,
}: {
  teacher: TeacherProfileData;
  scheduledPeriods: number;
  actions?: ReactNode;
}) {
  const statusStyle = statusPillClasses(teacher.active);
  const classTeacherLabel = teacher.classTeacherAssignments.length
    ? teacher.classTeacherAssignments.length === 1
      ? `${teacher.classTeacherAssignments[0].class.name} · ${teacher.classTeacherAssignments[0].section.name}`
      : `${teacher.classTeacherAssignments.length} sections`
    : "Unassigned";

  return (
    <section className="premium-card relative overflow-hidden rounded-2xl border border-primary/20">
      {/* Single-hue cobalt optical top accent bar */}
      <div className="h-[3px] w-full bg-gradient-to-r from-primary via-primary to-primary dark:from-primary dark:via-primary dark:to-primary" />

      {/* Primary Profile Content with fine architectural dot grid */}
      <div className="relative flex flex-col gap-4 bg-[radial-gradient(color-mix(in_oklab,var(--primary)_10%,transparent)_1px,transparent_1px),linear-gradient(125deg,color-mix(in_oklab,var(--secondary)_52%,var(--card))_0%,var(--card)_62%)] [background-size:16px_16px,100%_100%] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div className="relative shrink-0">
            {teacher.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={teacher.imageUrl}
                alt={teacher.fullName}
                className="size-15 rounded-2xl object-cover shadow-[0_6px_18px_-6px_rgb(11_18_32/0.25)] ring-2 ring-card ring-offset-2 ring-offset-primary/25 sm:size-18"
              />
            ) : (
              <div className="flex size-15 items-center justify-center rounded-2xl bg-gradient-to-b from-primary to-primary text-lg font-bold tracking-tight text-primary-foreground shadow-[0_8px_20px_-6px_color-mix(in_srgb,var(--primary)_50%,transparent),inset_0_1px_0_rgb(255_255_255/0.28)] ring-2 ring-card ring-offset-2 ring-offset-primary/20 dark:from-primary dark:to-primary dark:text-primary-foreground sm:size-18 sm:text-xl">
                {getInitials(teacher.fullName)}
              </div>
            )}
            <span
              title={teacher.active ? "Active" : "Inactive"}
              className="absolute -bottom-1 -right-1 flex size-4.5 items-center justify-center rounded-full bg-card shadow-xs ring-1 ring-border"
            >
              <span className={`size-2.5 rounded-full ${statusStyle.dot}`} />
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-border/90 bg-card/90 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-foreground/80 shadow-[inset_0_1px_0_rgb(255_255_255/0.75)] dark:shadow-none">
                {teacher.employeeId}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] dark:shadow-none ${statusStyle.pill}`}
              >
                <span className={`size-1.5 rounded-full ${statusStyle.dot}`} />
                {teacher.active ? "ACTIVE" : "INACTIVE"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  teacher.loginProvisioned
                    ? "border-primary/20 bg-secondary text-primary"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                <ShieldCheck className="size-3" />
                {teacher.loginProvisioned ? "Login active" : "No login"}
              </span>
            </div>

            <h1 className="truncate text-xl font-bold tracking-[-0.025em] text-foreground sm:text-2xl">
              {teacher.fullName}
            </h1>

            <p className="text-xs font-medium text-muted-foreground sm:text-sm">
              Teacher 360° profile · {teacher.designation || "Teaching staff"}
              {teacher.academicYear ? ` · Academic Session ${teacher.academicYear.name}` : ""}
            </p>

            {teacher.phone || teacher.email ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 print:hidden">
                {teacher.phone ? (
                  <a
                    href={`tel:${teacher.phone}`}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-primary"
                  >
                    <Phone className="size-3 text-primary" />
                    <span className="tabular-nums">{teacher.phone}</span>
                  </a>
                ) : null}
                {teacher.email ? (
                  <a
                    href={`mailto:${teacher.email}`}
                    className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 hover:text-primary"
                  >
                    <Mail className="size-3 shrink-0 text-primary" />
                    <span className="truncate">{teacher.email}</span>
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
              Class Teacher
            </p>
            <p className="truncate text-sm font-semibold text-foreground">{classTeacherLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none">
            <BookOpenCheck className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Allocations
            </p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">
              {teacher.allocations.length} subject{teacher.allocations.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/25 sm:px-4 sm:py-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-primary/15 dark:shadow-none">
            <Clock3 className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Weekly Periods
            </p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">
              {scheduledPeriods} period{scheduledPeriods === 1 ? "" : "s"}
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
              {teacher.academicYear?.name ?? "Not set"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function OverviewTab({
  teacher,
  scheduledPeriods,
}: {
  teacher: TeacherProfileData;
  scheduledPeriods: number;
}) {
  const accessFlags = [
    { label: "Login account", active: teacher.loginProvisioned, icon: ShieldCheck },
    { label: "Attendance access", active: teacher.attendanceAccess, icon: CalendarCheck2 },
    { label: "Marks & exams", active: teacher.marksEntryAccess || teacher.examAccess, icon: BookOpenCheck },
  ];

  return (
    <div className="grid gap-3.5 lg:grid-cols-3">
      {/* Primary Professional Identity */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85 lg:col-span-2">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <BriefcaseBusiness className="size-3.5" />
            </span>
            Professional Information
          </CardTitle>
        </CardHeader>

        <CardContent className="grid gap-2.5 p-3.5 sm:grid-cols-2 sm:p-4">
          <InfoTile icon={IdCard} label="Employee ID" value={teacher.employeeId} mono />
          <InfoTile icon={BriefcaseBusiness} label="Designation" value={teacher.designation || "Teaching staff"} />
          <InfoTile icon={GraduationCap} label="Qualification" value={teacher.qualification || "—"} />
          <InfoTile icon={CalendarDays} label="Joining Date" value={formatDate(teacher.joiningDate)} />
          <InfoTile
            icon={Clock3}
            label="Experience"
            value={teacher.experience == null ? "—" : `${teacher.experience} year${teacher.experience === 1 ? "" : "s"}`}
          />
          <InfoTile icon={CalendarDays} label="Weekly Periods" value={String(scheduledPeriods)} mono />
        </CardContent>
      </Card>

      {/* Contact & Account Status */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <Phone className="size-3.5" />
            </span>
            Contact &amp; Account
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-2.5 p-3.5 sm:p-4">
          <InfoTile
            icon={Phone}
            label="Primary Phone"
            value={teacher.phone || "—"}
            href={teacher.phone ? `tel:${teacher.phone}` : undefined}
            mono
          />
          <InfoTile
            icon={Mail}
            label="Email Address"
            value={teacher.email || "—"}
            href={teacher.email ? `mailto:${teacher.email}` : undefined}
          />
          <InfoTile
            icon={MapPin}
            label="Location"
            value={[teacher.city, teacher.district, teacher.state].filter(Boolean).join(", ") || "—"}
          />

          <div className="space-y-1.5 border-t border-border/70 pt-3">
            {accessFlags.map((flag) => {
              const Icon = flag.icon;
              return (
                <div
                  key={flag.label}
                  className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/20 px-3 py-2"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Icon className="size-3.5 text-primary" />
                    {flag.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${
                      flag.active
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {flag.active ? "Active" : "Off"}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailsTab({ teacher }: { teacher: TeacherProfileData }) {
  return (
    <div className="space-y-3.5">
      <DetailSection
        title="Identity & account"
        description="Employee identifier, personal record, and login account."
        icon={IdCard}
      >
        <DetailItem label="Employee ID" value={teacher.employeeId} mono />
        <DetailItem label="Full Name" value={teacher.fullName} />
        <DetailItem label="Gender" value={titleCase(teacher.gender)} />
        <DetailItem label="Date of Birth" value={formatDate(teacher.dob)} />
        <DetailItem label="Blood Group" value={teacher.bloodGroup} />
        <DetailItem label="Username" value={teacher.username} mono />
        <DetailItem label="Account Status" value={teacher.active ? "Active" : "Inactive"} />
        <DetailItem label="Login Provisioned" value={teacher.loginProvisioned ? "Yes" : "No"} />
      </DetailSection>

      <DetailSection
        title="Employment & contact"
        description="Role details, qualifications, and reachable contact channels."
        icon={BriefcaseBusiness}
      >
        <DetailItem label="Designation" value={teacher.designation || "Teaching staff"} />
        <DetailItem label="Qualification" value={teacher.qualification} />
        <DetailItem
          label="Experience"
          value={teacher.experience == null ? null : `${teacher.experience} years`}
        />
        <DetailItem label="Joining Date" value={formatDate(teacher.joiningDate)} />
        <DetailItem label="Primary Phone" value={teacher.phone} mono />
        <DetailItem label="Alternate Phone" value={teacher.alternatePhone} mono />
        <DetailItem label="Email Address" value={teacher.email} />
        <DetailItem label="Profile Created" value={formatDate(teacher.createdAt)} />
        <DetailItem label="Last Updated" value={formatDate(teacher.updatedAt)} />
      </DetailSection>

      <DetailSection
        title="Residential address"
        description="Current correspondence and location details."
        icon={MapPin}
      >
        <DetailItem label="Address" value={teacher.address} />
        <DetailItem label="City" value={teacher.city} />
        <DetailItem label="District" value={teacher.district} />
        <DetailItem label="State" value={teacher.state} />
        <DetailItem label="Pincode" value={teacher.pincode} mono />
      </DetailSection>
    </div>
  );
}

function TeachingTab({ teacher }: { teacher: TeacherProfileData }) {
  if (!teacher.allocations.length && !teacher.classTeacherAssignments.length) {
    return (
      <EmptyState
        icon={BookOpenCheck}
        title="No teaching work assigned"
        description="Assign subjects, classes, or a class-teacher responsibility to display current academic assignments here."
      />
    );
  }

  return (
    <div className="grid gap-3.5 xl:grid-cols-[1.4fr_0.6fr]">
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <BookOpenCheck className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Subject allocations</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Active academic-year classes and assigned subjects.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
              {teacher.allocations.length}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {teacher.allocations.length ? (
            <div className="divide-y divide-border/70">
              {teacher.allocations.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-secondary/20 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{item.subject.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.class.name} · Section {item.section.name}
                      {item.remarks ? ` · ${item.remarks}` : ""}
                    </p>
                  </div>
                  <span className="inline-flex w-fit items-center rounded-lg border border-primary/20 bg-secondary px-2.5 py-1 text-xs font-semibold tabular-nums text-primary">
                    {item.timetables.length} period{item.timetables.length === 1 ? "" : "s"}/week
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-5 text-sm text-muted-foreground">No subject allocations assigned.</p>
          )}
        </CardContent>
      </Card>

      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <div className="flex items-center gap-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <GraduationCap className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">Class teacher</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">Primary section ownership.</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 p-3.5 sm:p-4">
          {teacher.classTeacherAssignments.length ? (
            teacher.classTeacherAssignments.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border/75 bg-muted/25 p-3.5 transition-colors hover:border-primary/25"
              >
                <p className="text-sm font-semibold text-foreground">
                  {item.class.name} · Section {item.section.name}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{item.academicYear.name}</p>
                {item.remarks ? <p className="mt-2 text-xs text-muted-foreground">{item.remarks}</p> : null}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No class-teacher responsibility assigned.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TimetableTab({ teacher }: { teacher: TeacherProfileData }) {
  const schedule = teacher.allocations
    .flatMap((allocation) => allocation.timetables.map((entry) => ({ ...entry, allocation })))
    .sort(
      (a, b) =>
        dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) ||
        a.period.displayOrder - b.period.displayOrder,
    );
  const grouped = dayOrder
    .map((day) => ({ day, entries: schedule.filter((item) => item.day === day) }))
    .filter((item) => item.entries.length);

  if (!schedule.length) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No timetable periods"
        description="The teacher has no active timetable periods in the current academic year."
      />
    );
  }

  return (
    <div className="grid gap-3.5 lg:grid-cols-2 xl:grid-cols-3">
      {grouped.map((group) => (
        <Card key={group.day} className="premium-card overflow-hidden rounded-2xl border border-border/85">
          <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
                  <CalendarDays className="size-3.5" />
                </span>
                {titleCase(group.day)}
              </CardTitle>
              <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {group.entries.length} period{group.entries.length === 1 ? "" : "s"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 p-3.5">
            {group.entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-border/75 bg-muted/20 p-3 transition-colors hover:border-primary/25 hover:bg-secondary/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {entry.allocation.subject.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {entry.allocation.class.name} · Section {entry.allocation.section.name}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-primary/20 bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {entry.period.name}
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                  <Clock3 className="size-3" />
                  {entry.period.startTime} – {entry.period.endTime}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function AttendanceTab({ teacher, self }: { teacher: TeacherProfileData; self: boolean }) {
  const [academicYear, setAcademicYear] = useState(teacher.academicYear);
  const [academicYearId, setAcademicYearId] = useState(teacher.academicYear?.id ?? "");
  const [records, setRecords] = useState(teacher.staffAttendances);
  const [month, setMonth] = useState(initialMonth(teacher.academicYear));
  const [loading, setLoading] = useState(false);
  const monthOptions = useMemo(() => monthsForYear(academicYear), [academicYear]);
  const filteredRecords = useMemo(
    () => records.filter((record) => record.date.slice(0, 7) === month),
    [month, records],
  );
  const counts = filteredRecords.reduce<Record<string, number>>(
    (result, row) => ({ ...result, [row.status]: (result[row.status] ?? 0) + 1 }),
    {},
  );
  const presentWeighted = (counts.PRESENT ?? 0) + (counts.HALF_DAY ?? 0) * 0.5;
  const attendanceRate = filteredRecords.length
    ? Math.round((presentWeighted / filteredRecords.length) * 1000) / 10
    : null;
  const rateBarClass =
    attendanceRate === null
      ? "bg-muted"
      : attendanceRate >= 90
        ? "bg-emerald-600 dark:bg-emerald-400"
        : attendanceRate >= 75
          ? "bg-amber-600 dark:bg-amber-400"
          : "bg-rose-600 dark:bg-rose-400";

  async function changeAcademicYear(value: string) {
    if (!self || value === academicYearId) return;
    setAcademicYearId(value);
    setLoading(true);
    try {
      const response = await fetch(
        `/api/v1/teachers/me/attendance?academicYearId=${encodeURIComponent(value)}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message);
      setAcademicYear(result.data.academicYear);
      setRecords(result.data.records);
      setMonth(initialMonth(result.data.academicYear));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load attendance.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3.5">
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardContent className="grid gap-3 p-3.5 sm:grid-cols-2 sm:p-4">
          <div>
            <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Academic year
            </p>
            {self ? (
              <AcademicYearSelect value={academicYearId} onChange={changeAcademicYear} disabled={loading} />
            ) : (
              <div className="flex h-11 items-center rounded-xl border border-border/75 bg-muted/25 px-3 text-sm font-semibold sm:h-9">
                {academicYear?.name || "Not configured"}
              </div>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Month
            </p>
            <Select value={month} onValueChange={setMonth} disabled={loading || !monthOptions.length}>
              <SelectTrigger className="h-11 rounded-xl sm:h-9">
                <SelectValue placeholder="Choose month" />
              </SelectTrigger>
              <SelectContent>
                {monthOptions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {formatMonth(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoTile icon={CheckCircle2} label="Present" value={String(counts.PRESENT ?? 0)} mono />
        <InfoTile icon={XCircle} label="Absent" value={String(counts.ABSENT ?? 0)} mono />
        <InfoTile icon={Clock3} label="Half day" value={String(counts.HALF_DAY ?? 0)} mono />
        <InfoTile icon={FileClock} label="On leave" value={String(counts.ON_LEAVE ?? 0)} mono />
      </div>

      {attendanceRate !== null ? (
        <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
          <CardContent className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                Monthly attendance rate · {formatMonth(month)}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {filteredRecords.length} recorded day{filteredRecords.length === 1 ? "" : "s"} (half days counted as 0.5)
              </p>
            </div>
            <div className="flex items-center gap-3 sm:min-w-[240px]">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${rateBarClass}`}
                  style={{ width: `${Math.min(100, Math.max(0, attendanceRate))}%` }}
                />
              </div>
              <span className="min-w-14 text-right text-lg font-bold tabular-nums text-foreground">
                {attendanceRate.toFixed(1)}%
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {filteredRecords.length ? (
        <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
          <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Attendance history</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">Entries for {formatMonth(month)}.</p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="border-b border-border/75 bg-muted/20 text-left text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Check in</th>
                    <th className="px-4 py-3">Check out</th>
                    <th className="px-4 py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredRecords.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-secondary/20">
                      <td className="px-4 py-3 font-medium tabular-nums">{formatDate(row.date)}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            row.status === "PRESENT"
                              ? "success"
                              : row.status === "ABSENT"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {titleCase(row.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{row.checkIn || "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{row.checkOut || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.remarks || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={CalendarCheck2}
          title="No attendance for this month"
          description={`No staff attendance entries were recorded in ${formatMonth(month)}.`}
        />
      )}
    </div>
  );
}

function LeaveTab({
  teacher,
  self,
  onCreated,
}: {
  teacher: TeacherProfileData;
  self: boolean;
  onCreated: () => void;
}) {
  const [leaveType, setLeaveType] = useState("CASUAL");
  const [submitting, setSubmitting] = useState(false);

  async function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const startDate = String(form.get("startDate") || "");
    const endDate = String(form.get("endDate") || "");
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    const days = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
    if (!startDate || !endDate || days < 1) {
      toast.error("Choose a valid leave date range.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/teachers/me/leave-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveType,
          startDate,
          endDate,
          days,
          reason: String(form.get("reason") || ""),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message);
      toast.success("Leave request submitted.");
      formElement.reset();
      setLeaveType("CASUAL");
      onCreated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit leave request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {self ? (
        <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
          <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
            <div className="flex items-center gap-3">
              <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Send className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Request leave</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Submit a leave request for school review.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <form className="space-y-3.5" onSubmit={submitLeave}>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="space-y-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                  Leave type
                  <Select value={leaveType} onValueChange={setLeaveType}>
                    <SelectTrigger className="h-11 rounded-xl text-sm font-medium normal-case tracking-normal text-foreground sm:h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["CASUAL", "SICK", "EARNED", "MATERNITY", "PATERNITY", "COMPENSATORY", "UNPAID", "OTHER"].map(
                        (item) => (
                          <SelectItem key={item} value={item}>
                            {titleCase(item)}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </label>
                <label className="space-y-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                  From
                  <Input name="startDate" type="date" required className="h-11 rounded-xl text-sm normal-case tracking-normal sm:h-9" />
                </label>
                <label className="space-y-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                  Until
                  <Input name="endDate" type="date" required className="h-11 rounded-xl text-sm normal-case tracking-normal sm:h-9" />
                </label>
              </div>
              <label className="block space-y-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                Reason
                <Textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={1000}
                  placeholder="Explain the reason for your leave request"
                  className="rounded-xl text-sm normal-case tracking-normal text-foreground"
                />
              </label>
              <Button disabled={submitting} className="h-11 rounded-xl px-4 sm:h-9">
                <Send className="size-4" />
                {submitting ? "Submitting..." : "Submit leave request"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {teacher.staffLeaveRequests.length ? (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {teacher.staffLeaveRequests.map((leave) => (
            <Card key={leave.id} className="premium-card overflow-hidden rounded-2xl border border-border/85">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{titleCase(leave.leaveType)} leave</p>
                    <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                      {formatDate(leave.startDate)} – {formatDate(leave.endDate)} · {Number(leave.days)} day
                      {Number(leave.days) === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      leave.status === "APPROVED"
                        ? "success"
                        : leave.status === "REJECTED"
                          ? "destructive"
                          : "outline"
                    }
                  >
                    {titleCase(leave.status)}
                  </Badge>
                </div>
                <p className="mt-3 rounded-xl border border-border/70 bg-muted/25 p-3 text-sm text-foreground">
                  {leave.reason}
                </p>
                {leave.decisionNote ? (
                  <p className="mt-2.5 text-xs text-muted-foreground">Decision: {leave.decisionNote}</p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileClock}
          title="No leave requests"
          description="Submitted leave requests and school decisions will appear here."
        />
      )}
    </div>
  );
}

function PayrollTab({ teacher, self }: { teacher: TeacherProfileData; self: boolean }) {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const currentSalary = teacher.salaryStructures.find((item) => item.active) ?? teacher.salaryStructures[0];

  return (
    <div className="space-y-3.5">
      {currentSalary ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <InfoTile icon={BadgeIndianRupee} label="Basic salary" value={formatCurrency(Number(currentSalary.basicSalary))} mono />
          <InfoTile icon={CalendarDays} label="Effective from" value={formatDate(currentSalary.effectiveFrom)} />
          <InfoTile
            icon={BriefcaseBusiness}
            label="Structure status"
            value={currentSalary.active ? "Active" : "Historical"}
          />
        </div>
      ) : null}

      {teacher.payrollEntries.length ? (
        <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
          <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
            <CardTitle className="text-sm font-semibold">Payroll history</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">Generated monthly salary records and payslips.</p>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border/75 bg-muted/20 text-left text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                    <th className="px-4 py-3">Pay period</th>
                    <th className="px-4 py-3 text-right">Gross</th>
                    <th className="px-4 py-3 text-right">Deductions</th>
                    <th className="px-4 py-3 text-right">Net salary</th>
                    <th className="px-4 py-3 text-center">Payment</th>
                    <th className="px-4 py-3 text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {teacher.payrollEntries.map((entry) => (
                    <tr key={entry.id} className="transition-colors hover:bg-secondary/20">
                      <td className="px-4 py-3 font-medium">
                        {new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(
                          new Date(entry.payrollRun.year, entry.payrollRun.month - 1, 1),
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(entry.grossSalary))}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(entry.deductionTotal))}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(Number(entry.netSalary))}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={entry.paymentStatus === "PAID" ? "success" : "outline"}>
                          {titleCase(entry.paymentStatus)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline" className="h-11 rounded-lg px-3 sm:h-8">
                          <Link
                            href={
                              self
                                ? `/${schoolSlug}/teacher/profile/payslips/${entry.id}`
                                : `/${schoolSlug}/staff-operations/payslips/${entry.id}`
                            }
                          >
                            <Printer className="size-3.5" />
                            Open
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={BadgeIndianRupee}
          title="No payroll history"
          description="Generated payroll entries for this teacher will appear here."
        />
      )}
    </div>
  );
}

function AccessTab({ teacher }: { teacher: TeacherProfileData }) {
  const access = [
    { label: "Student details", value: teacher.studentDetailsAccess },
    { label: "Student fees", value: teacher.feeAccess },
    { label: "Results", value: teacher.resultAccess },
    { label: "Timetable", value: teacher.timetableAccess },
    { label: "Attendance", value: teacher.attendanceAccess },
    { label: "Homework", value: teacher.homeworkAccess },
    { label: "Exams", value: teacher.examAccess },
    { label: "Marks entry", value: teacher.marksEntryAccess },
  ];

  return (
    <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
      <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
            <KeyRound className="size-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">Workspace access</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Modules currently enabled for this teacher account.
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-2.5 p-3.5 sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
        {access.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-muted/25 px-3 py-2.5 transition-colors hover:border-primary/25"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={
                  item.value
                    ? "flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60"
                    : "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
                }
              >
                {item.value ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
              </div>
              <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
            </div>
            <Badge variant={item.value ? "success" : "secondary"}>{item.value ? "On" : "Off"}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function TeacherProfileSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="h-11 w-40 animate-pulse rounded-full bg-slate-200/90 sm:h-8 dark:bg-slate-800/80" />
      <div className="premium-card overflow-hidden rounded-2xl">
        <div className="h-[3px] w-full bg-primary/70" />
        <div className="motion-safe:animate-pulse p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="size-16 shrink-0 rounded-2xl bg-slate-200/90 sm:size-20 dark:bg-slate-800/80" />
            <div className="flex-1 space-y-2.5">
              <div className="flex gap-2">
                <div className="h-5 w-24 rounded-md bg-slate-200/90 dark:bg-slate-800/80" />
                <div className="h-5 w-16 rounded-full bg-slate-200/90 dark:bg-slate-800/80" />
              </div>
              <div className="h-7 w-56 rounded bg-slate-200/90 dark:bg-slate-800/80" />
              <div className="h-4 w-44 max-w-full rounded bg-slate-200/90 dark:bg-slate-800/80" />
            </div>
          </div>
        </div>
        <div className="grid motion-safe:animate-pulse grid-cols-2 border-t border-border/80 sm:grid-cols-4 sm:divide-x">
          <div className="h-16 border-b bg-muted/35 p-3.5 sm:border-b-0" />
          <div className="h-16 border-b bg-muted/25 p-3.5 sm:border-b-0" />
          <div className="h-16 bg-muted/35 p-3.5" />
          <div className="h-16 bg-muted/25 p-3.5" />
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-12 motion-safe:animate-pulse rounded-2xl bg-slate-200/90 dark:bg-slate-800/80" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-32 motion-safe:animate-pulse rounded-2xl bg-slate-200/90 dark:bg-slate-800/80" />
          <div className="h-32 motion-safe:animate-pulse rounded-2xl bg-slate-200/90 dark:bg-slate-800/80" />
        </div>
      </div>
    </div>
  );
}

export function TeacherProfile({
  teacherId,
  self = false,
}: {
  teacherId?: string;
  self?: boolean;
}) {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const { role } = useSchool();
  const [teacher, setTeacher] = useState<TeacherProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const canEdit = !self && (role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN");

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const endpoint = self
          ? "/api/v1/teachers/me/profile"
          : `/api/v1/teachers/${teacherId}/profile`;
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        if (!cancelled) setTeacher(response.ok && result.success ? result.data : null);
      } catch {
        if (!cancelled) setTeacher(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [refreshKey, self, teacherId]);

  const scheduledPeriods = useMemo(
    () => (teacher ? teacher.allocations.reduce((sum, item) => sum + item.timetables.length, 0) : 0),
    [teacher],
  );

  if (loading) return <TeacherProfileSkeleton />;
  if (!teacher) {
    return (
      <EmptyState
        icon={UserRound}
        title="Teacher profile unavailable"
        description="The teacher record could not be loaded or you do not have permission to view it."
        action={
          <Button type="button" variant="outline" onClick={() => setRefreshKey((value) => value + 1)}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3.5 pb-10 sm:space-y-4">
      {!self ? (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-11 rounded-full border-border/80 bg-card px-4 text-xs font-semibold shadow-xs hover:border-primary/40 hover:bg-secondary/60 sm:h-8 sm:px-3"
        >
          <Link href={`/${schoolSlug}/teachers`}>
            <ArrowLeft className="size-3.5 text-primary" /> Teacher directory
          </Link>
        </Button>
      ) : null}

      <TeacherProfileHeader
        teacher={teacher}
        scheduledPeriods={scheduledPeriods}
        actions={
          canEdit ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setEditOpen(true)}
              className="h-11 rounded-lg bg-gradient-to-b from-primary to-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-[0_1px_2px_rgb(11_18_32/0.14),0_6px_14px_-5px_color-mix(in_srgb,var(--primary)_42%,transparent)] hover:from-primary/90 hover:to-primary/90 dark:from-primary dark:to-primary dark:text-primary-foreground sm:h-8 sm:px-3"
            >
              <Pencil className="size-3.5" />
              Edit profile
            </Button>
          ) : null
        }
      />

      <Tabs defaultValue="overview" className="w-full">
        <div className="sticky top-0 z-10 -mx-1 bg-background/92 px-1 py-1.5 backdrop-blur-md">
          <div className="overflow-x-auto pb-0.5">
            <TabsList className="flex h-auto min-w-max w-full justify-start gap-1 rounded-2xl border border-border/85 bg-card p-1.5 shadow-sm">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="group relative min-h-11 shrink-0 gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-secondary/60 hover:text-foreground data-[state=active]:bg-gradient-to-b data-[state=active]:from-primary data-[state=active]:to-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_1px_2px_rgb(11_18_32/0.14),0_6px_14px_-5px_color-mix(in_srgb,var(--primary)_48%,transparent),inset_0_1px_0_rgb(255_255_255/0.24)] dark:data-[state=active]:from-primary dark:data-[state=active]:to-primary dark:data-[state=active]:text-primary-foreground sm:min-h-9 sm:text-[13px]"
                  >
                    <Icon className="size-4" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
        </div>

        <TabsContent value="overview" className="mt-3">
          <OverviewTab teacher={teacher} scheduledPeriods={scheduledPeriods} />
        </TabsContent>
        <TabsContent value="details" className="mt-3">
          <DetailsTab teacher={teacher} />
        </TabsContent>
        <TabsContent value="teaching" className="mt-3">
          <TeachingTab teacher={teacher} />
        </TabsContent>
        <TabsContent value="timetable" className="mt-3">
          <TimetableTab teacher={teacher} />
        </TabsContent>
        <TabsContent value="attendance" className="mt-3">
          <AttendanceTab teacher={teacher} self={self} />
        </TabsContent>
        <TabsContent value="leave" className="mt-3">
          <LeaveTab teacher={teacher} self={self} onCreated={() => setRefreshKey((value) => value + 1)} />
        </TabsContent>
        <TabsContent value="payroll" className="mt-3">
          <PayrollTab teacher={teacher} self={self} />
        </TabsContent>
        <TabsContent value="access" className="mt-3">
          <AccessTab teacher={teacher} />
        </TabsContent>
      </Tabs>
      {canEdit ? (
        <TeacherDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          mode="edit"
          teacherId={teacher.id}
          onSuccess={() => setRefreshKey((value) => value + 1)}
        />
      ) : null}
    </div>
  );
}
