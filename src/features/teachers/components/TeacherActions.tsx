"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Pencil } from "lucide-react";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ActionMenu } from "@/components/common/actions/ActionMenu";

import { TeacherDialog } from "./TeacherDialog";

type Props = {
  teacherId: string;
  teacherName?: string | null;
};

export function TeacherActions({ teacherId, teacherName }: Props) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <>
      <ActionMenu label={teacherName ? `Actions for ${teacherName}` : "Actions for teacher"}>
        <DropdownMenuItem asChild>
          <Link href={`teachers/${teacherId}`}>
            <Eye className="mr-2 h-4 w-4" />
            View profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setEditOpen(true)}>
          <Pencil className="mr-2 h-4 w-4" />
          Edit
        </DropdownMenuItem>
      </ActionMenu>

      <TeacherDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        mode="edit"
        teacherId={teacherId}
      />
    </>
  );
}
