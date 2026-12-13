"use client";

import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";

type StudentProfileHeaderData = {
  fullName: string | null;
  admissionNo: string;
  archivedAdmissionNo?: string | null;
  admissionNumberReused?: boolean;
  status: string;
  enrollments: { class?: {name:string}; section?: {name:string}; academicYear?: {name:string}; houseAssignment: { house: { name: string; color: string | null; iconUrl: string | null } } | null }[];
};

type Props = {
  student: StudentProfileHeaderData;
};

export function StudentProfileHeader({ student }: Props) {
  const initial = student.fullName?.charAt(0).toUpperCase() || "?";
  const enrollment=student.enrollments[0];
  const house = enrollment?.houseAssignment?.house ?? null;

  return (
    <div className="flex items-center min-w-0 gap-3 rounded-xl border bg-card p-4 sm:gap-4">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary sm:size-16">
        {initial}
      </div>

      <div className="min-w-0 space-y-1.5">
        <h2 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
          {student.fullName || "Student name not provided"}
        </h2>

        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Admission No: {student.archivedAdmissionNo ?? student.admissionNo}{student.archivedAdmissionNo ? " (released)" : student.admissionNumberReused ? " (reassigned)" : ""}</span>
          <span>·</span>
          {house ? <span className="inline-flex items-center gap-1.5 font-medium text-foreground">{house.iconUrl ? <HouseIcon src={house.iconUrl} /> : <Shield className="size-5" style={{ color: house.color || "#64748b" }} />}{house.name}</span> : <span>—</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{student.status.replaceAll("_", " ")}</Badge>{enrollment?.class&&<Badge variant="secondary">{enrollment.class.name}{enrollment.section?" · "+enrollment.section.name:""}</Badge>}{enrollment?.academicYear&&<span className="text-xs text-muted-foreground">Latest listed enrollment · {enrollment.academicYear.name}</span>}</div>
      </div>
    </div>
  );
}

function HouseIcon({ src }: { src: string }) {
  // House emblems may use a school-managed external provider.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="size-6 rounded object-contain" />;
}
