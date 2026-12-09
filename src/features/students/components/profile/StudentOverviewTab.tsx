"use client";

import {
  CalendarDays,
  Mail,
  Phone,
  UserRound,
  VenusAndMars,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Student = {
  admissionNo: string;
  fullName: string | null;
  gender: string;
  dob: string | null;
  phone: string | null;
  email: string | null;
};

type Props = {
  student: Student;
};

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

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="group rounded-lg border bg-card p-3 transition-colors hover:bg-muted/30">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-4.5" />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>

          <p className="mt-1 break-all font-semibold text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}

export function StudentOverviewTab({ student }: Props) {
  return (
    <div className="space-y-3">
      {/* Personal information */}

      <Card className="rounded-2xl border shadow-sm">
        <CardHeader className="border-b bg-muted/20">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserRound className="size-5 text-primary" />
            Personal Information
          </CardTitle>

          <p className="text-sm text-muted-foreground">
            Basic personal details of the student.
          </p>
        </CardHeader>

        <CardContent className="p-3 sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoItem
              icon={UserRound}
              label="Admission Number"
              value={student.admissionNo || "—"}
            />

            <InfoItem
              icon={UserRound}
              label="Student Name"
              value={student.fullName || "—"}
            />

            <InfoItem
              icon={VenusAndMars}
              label="Gender"
              value={student.gender || "—"}
            />

            <InfoItem
              icon={CalendarDays}
              label="Date of Birth"
              value={formatDate(student.dob)}
            />

            <InfoItem icon={Phone} label="Phone" value={student.phone || "—"} />

            <InfoItem icon={Mail} label="Email" value={student.email || "—"} />
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
