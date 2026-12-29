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
import { StudentPhoneValue } from "./StudentPhoneValue";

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
    <div className="min-w-0 rounded-xl border border-border/75 bg-muted/25 px-3 py-2.5 transition-colors hover:border-primary/25 hover:bg-secondary/20">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
        {label}
      </p>
      <div
        className={`mt-0.5 break-words text-sm font-semibold ${
          empty ? "text-muted-foreground/55" : "text-foreground"
        } ${mono ? "font-mono tabular-nums" : "tabular-nums"}`}
      >
        {rendered}
      </div>
    </div>
  );
}

const sectionIconTones = {
  indigo: "bg-secondary text-primary",
  emerald: "bg-secondary text-primary",
  sky: "bg-secondary text-primary",
  rose: "bg-secondary text-primary",
  amber: "bg-secondary text-primary",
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
    <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
      <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex size-8.5 shrink-0 items-center justify-center rounded-lg ${sectionIconTones[tone]}`}
          >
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

export function StudentDetailsTab({ student }: Props) {
  return (
    <div className="space-y-3.5">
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
        <DetailItem label="Primary Phone" value={<StudentPhoneValue label="primary phone" value={student.phone} vaultProtected={student.hasEncryptedContacts} />} />
        <DetailItem label="Alternate Phone" value={<StudentPhoneValue label="alternate phone" value={student.alternatePhone} vaultProtected={student.hasEncryptedContacts} />} />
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
        <DetailItem label="Father's Phone" value={<StudentPhoneValue label="father's phone" value={student.fatherPhone} vaultProtected={student.hasEncryptedContacts} />} />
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
        <DetailItem label="Mother's Phone" value={<StudentPhoneValue label="mother's phone" value={student.motherPhone} vaultProtected={student.hasEncryptedContacts} />} />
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
        <DetailItem label="Guardian Phone" value={<StudentPhoneValue label="guardian phone" value={student.guardianPhone} vaultProtected={student.hasEncryptedContacts} />} />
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
        <DetailItem label="Doctor Phone" value={<StudentPhoneValue label="doctor phone" value={student.doctorPhone} vaultProtected={student.hasEncryptedContacts} />} />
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
