"use client";

import {
  Bus,
  CalendarDays,
  Droplets,
  Hash,
  Home,
  IdCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  VenusAndMars,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Student = {
  admissionNo: string;
  fullName: string | null;
  gender: string;
  dob: string | null;
  joinedDate?: string | null;
  phone: string | null;
  alternatePhone?: string | null;
  email: string | null;
  bloodGroup?: string | null;
  category?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  isRte?: boolean;
  transportRequired?: boolean;
  hostelRequired?: boolean;
  apaarId?: string | null;
  penNo?: string | null;
};

type Props = {
  student: Student;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatEnum(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatLocation(student: Student) {
  const parts = [student.address, student.city, student.state, student.pincode]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : "—";
}

function InfoTile({
  icon: Icon,
  label,
  value,
  tone = "indigo",
  mono = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  tone?: "indigo" | "violet" | "emerald" | "amber" | "rose" | "sky";
  mono?: boolean;
}) {
  const toneClass = {
    indigo:
      "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
    violet:
      "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
    emerald:
      "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
    amber:
      "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
    rose: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
    sky: "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
  }[tone];

  const isEmpty = value === "—";

  return (
    <div className="flex items-start gap-3.5 rounded-2xl border bg-muted/20 p-3.5 transition-colors hover:bg-muted/35">
      <div
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}
      >
        <Icon className="size-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </p>
        <p
          className={`mt-1 break-words text-sm font-semibold ${
            isEmpty ? "text-muted-foreground/60" : "text-foreground"
          } ${mono ? "font-mono tabular-nums" : "tabular-nums"}`}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export function StudentOverviewTab({ student }: Props) {
  const serviceFlags = [
    {
      label: "RTE Quota",
      active: Boolean(student.isRte),
      icon: ShieldCheck,
    },
    {
      label: "School Transport",
      active: Boolean(student.transportRequired),
      icon: Bus,
    },
    {
      label: "Hostel Facility",
      active: Boolean(student.hostelRequired),
      icon: Home,
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Primary Personal Identity */}
      <Card className="overflow-hidden rounded-2xl border shadow-xs lg:col-span-2">
        <CardHeader className="border-b bg-muted/20 py-3.5">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <UserRound className="size-4 text-indigo-600 dark:text-indigo-400" />
            Personal Information
          </CardTitle>
        </CardHeader>

        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <InfoTile
            icon={Hash}
            label="Admission Number"
            value={student.admissionNo || "—"}
            tone="indigo"
            mono
          />
          <InfoTile
            icon={UserRound}
            label="Full Name"
            value={student.fullName || "—"}
            tone="violet"
          />
          <InfoTile
            icon={VenusAndMars}
            label="Gender"
            value={formatEnum(student.gender)}
            tone="sky"
          />
          <InfoTile
            icon={CalendarDays}
            label="Date of Birth"
            value={formatDate(student.dob)}
            tone="amber"
          />
          <InfoTile
            icon={Droplets}
            label="Blood Group"
            value={student.bloodGroup || "—"}
            tone="rose"
          />
          <InfoTile
            icon={IdCard}
            label="APAAR / PEN ID"
            value={student.apaarId || student.penNo || "—"}
            tone="emerald"
            mono
          />
        </CardContent>
      </Card>

      {/* Contact & Campus Services */}
      <Card className="overflow-hidden rounded-2xl border shadow-xs">
        <CardHeader className="border-b bg-muted/20 py-3.5">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Phone className="size-4 text-emerald-600 dark:text-emerald-400" />
            Contact &amp; Services
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3 p-4 sm:p-5">
          <InfoTile
            icon={Phone}
            label="Primary Phone"
            value={student.phone || "—"}
            tone="emerald"
          />
          <InfoTile
            icon={Mail}
            label="Email Address"
            value={student.email || "—"}
            tone="sky"
          />
          <InfoTile
            icon={MapPin}
            label="Address"
            value={formatLocation(student)}
            tone="amber"
          />

          <div className="border-t pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Campus Flags
            </p>
            <div className="flex flex-wrap gap-2">
              {serviceFlags.map((flag) => {
                const Icon = flag.icon;
                return (
                  <span
                    key={flag.label}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                      flag.active
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                        : "border-border bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    {flag.label}: {flag.active ? "Yes" : "No"}
                  </span>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
