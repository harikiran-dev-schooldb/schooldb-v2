"use client";

import {
  BriefcaseBusiness,
  GraduationCap,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Student = {
  fatherName: string | null;
  fatherPhone: string | null;
  fatherEmail: string | null;
  fatherOccupation: string | null;
  fatherQualification: string | null;
  fatherIncome: string | number | null;
  fatherAadhar: string | null;

  motherName: string | null;
  motherPhone: string | null;
  motherEmail: string | null;
  motherOccupation: string | null;
  motherQualification: string | null;
  motherIncome: string | number | null;
  motherAadhar: string | null;

  guardianName: string | null;
  guardianRelation: string | null;
  guardianPhone: string | null;
};

type Props = {
  student: Student;
};

function display(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  return String(value);
}

function maskAadhar(value: string | null) {
  if (!value) return "—";
  const cleaned = value.replace(/\s/g, "");
  if (cleaned.length <= 4) return cleaned;
  return `XXXX XXXX ${cleaned.slice(-4)}`;
}

function ParentCard({
  title,
  name,
  phone,
  email,
  occupation,
  qualification,
  income,
  aadhar,
  icon: Icon,
  iconClassName,
}: {
  title: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  occupation: string | null;
  qualification: string | null;
  income: string | number | null;
  aadhar: string | null;
  icon: typeof UserRound;
  iconClassName: string;
}) {
  const hasDetails =
    !!name ||
    !!phone ||
    !!email ||
    !!occupation ||
    !!qualification ||
    !!income ||
    !!aadhar;

  return (
    <Card className="overflow-hidden rounded-2xl border shadow-xs">
      <CardHeader className="border-b bg-muted/20 py-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex size-9 items-center justify-center rounded-xl ${iconClassName}`}
            >
              <Icon className="size-4.5" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">{title}</CardTitle>
              <p className="text-xs text-muted-foreground">Parent information</p>
            </div>
          </div>

          <Badge variant={hasDetails ? "success" : "outline"}>
            {hasDetails ? "Available" : "Not provided"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        {!hasDetails ? (
          <div className="flex py-6 items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">
              No information has been provided.
            </p>
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Name</p>
              <p className="mt-1 text-base font-semibold">{display(name)}</p>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <Phone className="size-3.5 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">Phone</p>
              </div>
              <p className="mt-1 font-medium tabular-nums">{display(phone)}</p>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <Mail className="size-3.5 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">Email</p>
              </div>
              <p className="mt-1 break-all font-medium">{display(email)}</p>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <BriefcaseBusiness className="size-3.5 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">
                  Occupation
                </p>
              </div>
              <p className="mt-1 font-medium">{display(occupation)}</p>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <GraduationCap className="size-3.5 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">
                  Qualification
                </p>
              </div>
              <p className="mt-1 font-medium">{display(qualification)}</p>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Annual Income
              </p>
              <p className="mt-1 font-medium tabular-nums">
                {income !== null && income !== undefined && income !== ""
                  ? `₹${Number(income).toLocaleString("en-IN")}`
                  : "—"}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">
                  Aadhaar
                </p>
              </div>
              <p className="mt-1 font-medium tabular-nums tracking-wide">
                {maskAadhar(aadhar)}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StudentParentsTab({ student }: Props) {
  const hasGuardian = Boolean(
    student.guardianName || student.guardianRelation || student.guardianPhone,
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <ParentCard
          title="Father"
          name={student.fatherName}
          phone={student.fatherPhone}
          email={student.fatherEmail}
          occupation={student.fatherOccupation}
          qualification={student.fatherQualification}
          income={student.fatherIncome}
          aadhar={student.fatherAadhar}
          icon={UserRound}
          iconClassName="bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
        />

        <ParentCard
          title="Mother"
          name={student.motherName}
          phone={student.motherPhone}
          email={student.motherEmail}
          occupation={student.motherOccupation}
          qualification={student.motherQualification}
          income={student.motherIncome}
          aadhar={student.motherAadhar}
          icon={UserRound}
          iconClassName="bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
        />
      </div>

      <Card className="overflow-hidden rounded-2xl border shadow-xs">
        <CardHeader className="border-b bg-muted/20 py-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                <ShieldCheck className="size-4.5" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Guardian</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Alternate guardian &amp; emergency contact
                </p>
              </div>
            </div>
            <Badge variant={hasGuardian ? "success" : "outline"}>
              {hasGuardian ? "Available" : "Not provided"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          {!hasGuardian ? (
            <div className="flex py-5 items-center justify-center">
              <p className="text-sm text-muted-foreground">
                No guardian information has been provided.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Guardian Name
                </p>
                <p className="mt-1 font-semibold">
                  {display(student.guardianName)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Relationship
                </p>
                <p className="mt-1 font-semibold">
                  {display(student.guardianRelation)}
                </p>
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <Phone className="size-3.5 text-muted-foreground" />
                  <p className="text-xs font-medium text-muted-foreground">
                    Phone
                  </p>
                </div>
                <p className="mt-1 font-semibold tabular-nums">
                  {display(student.guardianPhone)}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
