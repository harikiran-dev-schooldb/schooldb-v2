"use client";

import { useState } from "react";

import { Pencil } from "lucide-react";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { ActionMenu } from "@/components/common/actions/ActionMenu";

import { StudentEnrollmentDialog } from "./StudentEnrollmentDialog";

type Props = {
  enrollmentId: string;
  studentName?: string;
};

export function StudentEnrollmentActions({ enrollmentId, studentName }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ActionMenu label={studentName ? `Actions for ${studentName}` : "Actions for enrollment"}>
        <DropdownMenuItem onClick={() => setOpen(true)}>
          <Pencil className="mr-2 h-4 w-4" />
          Edit
        </DropdownMenuItem>
      </ActionMenu>

      <StudentEnrollmentDialog
        open={open}
        onOpenChange={setOpen}
        mode="edit"
        enrollmentId={enrollmentId}
      />
    </>
  );
}
