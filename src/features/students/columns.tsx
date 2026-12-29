"use client";

import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { ChevronRight, Phone, UserRound } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StudentActions } from "./components/StudentActions";
import { StudentListItem } from "./types";

function getInitials(name: string | null) {
  if (!name) return "ST";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDob(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatGender(value: StudentListItem["gender"]) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

export const studentColumns: ColumnDef<StudentListItem>[] = [
  {
    accessorKey: "admissionNo",
    header: "Admission No",
    cell: ({ row }) => (
      <span className="inline-flex rounded-lg border border-border/60 bg-muted/50 px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
        {row.original.admissionNo}
      </span>
    ),
  },

  {
    accessorKey: "fullName",
    header: "Student",
    cell: ({ row }) => {
      const student = row.original;
      const classSection = [student.className, student.sectionName]
        .filter(Boolean)
        .join(" · ");

      return (
        <Link
          href={`students/${student.id}?tab=overview`}
          className="group flex min-w-[220px] items-center gap-3"
        >
          <Avatar className="size-10 shrink-0 border border-primary/10 bg-primary/5 shadow-sm transition-transform duration-200 group-hover:scale-105">
            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
              {getInitials(student.fullName)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="truncate font-semibold text-foreground transition-colors group-hover:text-primary">
                {student.fullName ?? "Unnamed student"}
              </p>

              {student.isRte && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-emerald-700 uppercase">
                  RTE
                </span>
              )}

              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>

            {classSection && (
              <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                {classSection}
              </p>
            )}
          </div>
        </Link>
      );
    },
  },

  {
    accessorKey: "fatherName",
    enableHiding: true,
    header: "Parent Name",
    cell: ({ row }) => (
      <div className="flex min-w-[160px] items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-lg bg-muted">
          <UserRound className="size-3.5 text-muted-foreground" />
        </div>

        <span className="truncate text-sm font-medium text-foreground">
          {row.original.fatherName || "—"}
        </span>
      </div>
    ),
  },

  {
    accessorKey: "phone",
    enableHiding: true,
    header: "Mobile Number",
    cell: ({ row }) => (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Phone className="size-3.5 text-primary/70" />
        <span className="font-medium tabular-nums text-foreground/80">
          {row.original.phone || "—"}
        </span>
      </div>
    ),
  },

  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },

  {
    accessorKey: "className",
    header: "Class",
    enableHiding: true,
    cell: ({ row }) => (
      <span className="font-medium text-foreground">
        {row.original.className || "—"}
      </span>
    ),
  },

  {
    accessorKey: "sectionName",
    header: "Section",
    enableHiding: true,
    cell: ({ row }) => (
      <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-muted/60 px-2 py-0.5 text-xs font-semibold text-foreground">
        {row.original.sectionName || "—"}
      </span>
    ),
  },

  {
    accessorKey: "rollNo",
    enableHiding: true,
    header: "Roll No",
    cell: ({ row }) => (
      <span className="font-mono text-sm font-medium tabular-nums text-foreground">
        {row.original.rollNo || "—"}
      </span>
    ),
  },

  {
    accessorKey: "dob",
    enableHiding: true,
    header: "Date of Birth",
    cell: ({ row }) => (
      <span className="text-sm tabular-nums text-foreground/85">
        {formatDob(row.original.dob)}
      </span>
    ),
  },

  {
    accessorKey: "gender",
    enableHiding: true,
    header: "Gender",
    cell: ({ row }) => (
      <span className="text-sm text-foreground/85">
        {formatGender(row.original.gender)}
      </span>
    ),
  },

  {
    accessorKey: "bloodGroup",
    enableHiding: true,
    header: "Blood Group",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-foreground/85">
        {row.original.bloodGroup || "—"}
      </span>
    ),
  },

  {
    accessorKey: "isRte",
    enableHiding: true,
    header: "RTE Status",
    cell: ({ row }) => (
      <span
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
          row.original.isRte
            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            : "border-border bg-muted/50 text-muted-foreground"
        }`}
      >
        {row.original.isRte ? "RTE" : "Non-RTE"}
      </span>
    ),
  },

  {
    id: "actions",
    header: () => <span className="block text-right">Actions</span>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <StudentActions
          studentId={row.original.id}
          studentName={row.original.fullName || row.original.admissionNo}
        />
      </div>
    ),
  },
];
