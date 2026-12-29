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
import { StudentPhoneValue } from "./StudentPhoneValue";

type Student = {
  hasEncryptedContacts?: boolean;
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
  mono = false,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  tone?: "cobalt" | "violet" | "emerald" | "amber" | "rose" | "teal";
  mono?: boolean;
  href?: string;
}) {
  const isEmpty = value === "—";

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
          {value}
        </p>
      </div>
    </>
  );

  if (href && !isEmpty) {
    return (
      <a
        href={href}
        className="group flex items-start gap-3 rounded-xl border border-border/75 bg-muted/25 p-3 transition-colors hover:border-primary/35 hover:bg-secondary/30"
      >
        {content}
      </a>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/75 bg-muted/25 p-3 transition-colors hover:border-primary/25 hover:bg-secondary/20">
      {content}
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
    <div className="grid gap-3.5 lg:grid-cols-3">
      {/* Primary Personal Identity */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85 lg:col-span-2">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <UserRound className="size-3.5" />
            </span>
            Personal Information
          </CardTitle>
        </CardHeader>

        <CardContent className="grid gap-2.5 p-3.5 sm:grid-cols-2 sm:p-4">
          <InfoTile
            icon={Hash}
            label="Admission Number"
            value={student.admissionNo || "—"}
            mono
          />
          <InfoTile
            icon={UserRound}
            label="Full Name"
            value={student.fullName || "—"}
          />
          <InfoTile
            icon={VenusAndMars}
            label="Gender"
            value={formatEnum(student.gender)}
          />
          <InfoTile
            icon={CalendarDays}
            label="Date of Birth"
            value={formatDate(student.dob)}
          />
          <InfoTile
            icon={Droplets}
            label="Blood Group"
            value={student.bloodGroup || "—"}
          />
          <InfoTile
            icon={IdCard}
            label="APAAR / PEN ID"
            value={student.apaarId || student.penNo || "—"}
            mono
          />
        </CardContent>
      </Card>

      {/* Contact & Campus Services */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <Phone className="size-3.5" />
            </span>
            Contact &amp; Services
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-2.5 p-3.5 sm:p-4">
          <InfoTile
            icon={Phone}
            label="Primary Phone"
            value={<StudentPhoneValue label="primary phone" value={student.phone} vaultProtected={student.hasEncryptedContacts} />}
            mono
          />
          <InfoTile
            icon={Mail}
            label="Email Address"
            value={student.email || "—"}
            href={student.email ? `mailto:${student.email}` : undefined}
          />
          <InfoTile
            icon={MapPin}
            label="Address"
            value={formatLocation(student)}
          />

          <div className="border-t border-border/75 pt-3">
            <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Campus Flags
            </p>
            <div className="flex flex-wrap gap-1.5">
              {serviceFlags.map((flag) => {
                const Icon = flag.icon;
                return (
                  <span
                    key={flag.label}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      flag.active
                        ? "border-primary/30 bg-secondary text-secondary-foreground"
                        : "border-border bg-muted/45 text-muted-foreground"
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
