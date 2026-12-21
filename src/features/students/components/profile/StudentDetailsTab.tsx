"use client";

import type { ReactNode } from "react";
import {
  Activity,
  HeartPulse,
  Home,
  IdCard,
  ShieldCheck,
  UsersRound,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";

import type { StudentProfileData } from "./StudentProfile";
import { StudentContactVaultCard } from "@/features/privacy/StudentContactVaultCard";

type Props = {
  student: StudentProfileData;
};

function isEmpty(value: ReactNode) {
  return value === null || value === undefined || value === "" || value === "—";
}

function display(value: ReactNode) {
  return value === null || value === undefined || value === "" ? "—" : value;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatSchoolDateTimeMedium(date);
}

function formatEnum(value: string | null) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function maskAadhaar(value: string | null) {
  if (!value) return "—";
  const cleaned = value.replace(/\s/g, "");
  return cleaned.length <= 4 ? cleaned : `XXXX XXXX ${cleaned.slice(-4)}`;
}

function formatIncome(value: string | number | null) {
  if (value === null || value === "") return "—";
  return `₹${Number(value).toLocaleString("en-IN")}`;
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
  const rendered = display(value);
  const empty = isEmpty(rendered);
  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-muted/20 px-3.5 py-3 transition-colors hover:bg-muted/35">
      <p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
        {label}
      </p>
      <div
        className={`mt-1 break-words text-sm font-semibold ${
          empty ? "text-muted-foreground/55" : "text-foreground"
        } ${mono ? "font-mono tabular-nums" : "tabular-nums"}`}
      >
        {rendered}
      </div>
    </div>
  );
}

const sectionIconTones = {
  indigo:
    "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
  emerald:
    "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
  sky: "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
  rose: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
  amber:
    "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
  slate: "bg-muted text-muted-foreground",
} as const;

function DetailSection({
  title,
  description,
  icon: Icon,
  tone,
  children,
}: {
  title: string;
  description: string;
  icon: typeof IdCard;
  tone: keyof typeof sectionIconTones;
  children: ReactNode;
}) {
  return (
    <Card className="overflow-hidden rounded-2xl border shadow-xs">
      <CardHeader className="border-b bg-muted/20 py-3.5">
        <div className="flex items-center gap-3">
          <div
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${sectionIconTones[tone]}`}
          >
            <Icon className="size-4.5" />
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
        {children}
      </CardContent>
    </Card>
  );
}

export function StudentDetailsTab({ student }: Props) {
  return (
    <div className="space-y-4">
      <StudentContactVaultCard studentId={student.id} />

      <DetailSection
        title="Identity & account"
        description="Admission, personal and login information."
        icon={IdCard}
        tone="indigo"
      >
        <DetailItem label="Admission Number" value={student.admissionNo} mono />
        <DetailItem label="Student Name" value={student.fullName} />
        <DetailItem label="Gender" value={formatEnum(student.gender)} />
        <DetailItem label="Date of Birth" value={formatDate(student.dob)} />
        <DetailItem label="Joined Date" value={formatDate(student.joinedDate)} />
        <DetailItem label="Status" value={formatEnum(student.status)} />
        <DetailItem
          label="Username"
          value={student.username || `STD_${student.admissionNo}`}
          mono
        />
        <DetailItem label="Profile Image URL" value={student.imageUrl} />
      </DetailSection>

      <DetailSection
        title="Government & demographic details"
        description="Official identifiers and demographic information."
        icon={ShieldCheck}
        tone="emerald"
      >
        <DetailItem
          label="Student Aadhaar"
          value={maskAadhaar(student.studentAadhar)}
          mono
        />
        <DetailItem label="APAAR ID" value={student.apaarId} mono />
        <DetailItem label="PEN Number" value={student.penNo} mono />
        <DetailItem label="EMIS Number" value={student.emisNo} mono />
        <DetailItem label="Blood Group" value={student.bloodGroup} />
        <DetailItem label="Nationality" value={student.nationality} />
        <DetailItem label="Mother Tongue" value={student.motherTongue} />
        <DetailItem label="Religion" value={formatEnum(student.religion)} />
        <DetailItem label="Category" value={formatEnum(student.category)} />
        <DetailItem label="RTE Student" value={student.isRte ? "Yes" : "No"} />
        <DetailItem label="Caste" value={student.caste} />
        <DetailItem label="Sub-caste" value={student.subCaste} />
      </DetailSection>

      <DetailSection
        title="Contact & address"
        description="Communication and residential information."
        icon={Home}
        tone="sky"
      >
        <DetailItem label="Primary Phone" value={student.phone} />
        <DetailItem label="Alternate Phone" value={student.alternatePhone} />
        <DetailItem label="Student Email" value={student.email} />
        <DetailItem label="Address" value={student.address} />
        <DetailItem label="City" value={student.city} />
        <DetailItem label="District" value={student.district} />
        <DetailItem label="State" value={student.state} />
        <DetailItem label="PIN Code" value={student.pincode} mono />
        <DetailItem label="Country" value={student.country} />
      </DetailSection>

      <DetailSection
        title="Parents & guardian"
        description="Family identity, contact and occupation details."
        icon={UsersRound}
        tone="rose"
      >
        <DetailItem label="Father's Name" value={student.fatherName} />
        <DetailItem label="Father's Phone" value={student.fatherPhone} />
        <DetailItem label="Father's Email" value={student.fatherEmail} />
        <DetailItem
          label="Father's Aadhaar"
          value={maskAadhaar(student.fatherAadhar)}
          mono
        />
        <DetailItem label="Father's Occupation" value={student.fatherOccupation} />
        <DetailItem
          label="Father's Qualification"
          value={student.fatherQualification}
        />
        <DetailItem
          label="Father's Annual Income"
          value={formatIncome(student.fatherIncome)}
        />
        <DetailItem label="Mother's Name" value={student.motherName} />
        <DetailItem label="Mother's Phone" value={student.motherPhone} />
        <DetailItem label="Mother's Email" value={student.motherEmail} />
        <DetailItem
          label="Mother's Aadhaar"
          value={maskAadhaar(student.motherAadhar)}
          mono
        />
        <DetailItem label="Mother's Occupation" value={student.motherOccupation} />
        <DetailItem
          label="Mother's Qualification"
          value={student.motherQualification}
        />
        <DetailItem
          label="Mother's Annual Income"
          value={formatIncome(student.motherIncome)}
        />
        <DetailItem label="Guardian Name" value={student.guardianName} />
        <DetailItem label="Guardian Phone" value={student.guardianPhone} />
        <DetailItem
          label="Guardian Relationship"
          value={student.guardianRelation}
        />
      </DetailSection>

      <DetailSection
        title="Health & services"
        description="Medical contacts, health notes and school services."
        icon={HeartPulse}
        tone="amber"
      >
        <DetailItem label="Doctor Name" value={student.doctorName} />
        <DetailItem label="Doctor Phone" value={student.doctorPhone} />
        <DetailItem
          label="Medical Conditions"
          value={student.medicalConditions}
        />
        <DetailItem label="Allergies" value={student.allergies} />
        <DetailItem
          label="Transport Required"
          value={student.transportRequired ? "Yes" : "No"}
        />
        <DetailItem
          label="Hostel Required"
          value={student.hostelRequired ? "Yes" : "No"}
        />
        <DetailItem label="Remarks" value={student.remarks} />
      </DetailSection>

      <DetailSection
        title="Record history"
        description="Status notes and database audit information."
        icon={Activity}
        tone="slate"
      >
        <DetailItem label="Record ID" value={student.id} mono />
        <DetailItem label="Created" value={formatDateTime(student.createdAt)} />
        <DetailItem
          label="Last Updated"
          value={formatDateTime(student.updatedAt)}
        />
        <DetailItem
          label="Status Changed"
          value={formatDateTime(student.statusChangedAt)}
        />
        <DetailItem label="Status Remarks" value={student.statusRemarks} />
      </DetailSection>
    </div>
  );
}
