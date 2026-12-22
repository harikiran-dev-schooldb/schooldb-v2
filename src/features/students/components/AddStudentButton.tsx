"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StudentDialog } from "./StudentDialog";

export function AddStudentButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="lg"
        onClick={() => setOpen(true)}
        className="h-11 rounded-xl px-5 font-semibold"
      >
        <UserPlus className="size-4" aria-hidden="true" />
        <span>Add Student</span>
      </Button>

      <StudentDialog open={open} onOpenChange={setOpen} mode="create" />
    </>
  );
}
