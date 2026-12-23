"use client";

import { useGuardedDialog } from "@/components/common/forms/useFormNavigationGuard";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { StudentForm } from "./StudentForm";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  studentId?: string;
  onSuccess?: () => void;
};

export function StudentDialog({
  open,
  onOpenChange,
  mode,
  studentId,
  onSuccess,
}: Props) {
  const guard = useGuardedDialog(onOpenChange);
  const isCreate = mode === "create";

  function handleSuccess() {
    guard.closeSaved();
    onSuccess?.();
  }

  return (
    <Dialog open={open} onOpenChange={guard.changeOpen}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto rounded-3xl border-border/70 bg-card p-0 shadow-2xl sm:rounded-3xl">
        <DialogHeader className="border-b border-border/60 bg-muted/30 px-4 py-4 sm:px-8">
          <div className="inline-flex w-fit items-center rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold tracking-[0.18em] text-primary uppercase">
            Student management
          </div>

          <DialogTitle className="mt-3 text-2xl font-bold tracking-tight">
            {isCreate ? "Add a new student" : "Edit student"}
          </DialogTitle>

          <DialogDescription className="max-w-xl text-sm leading-6 text-muted-foreground">
            {isCreate
              ? "Create a complete student record with identity, family, address, medical, and service details."
              : "Review and update the student's complete school record."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 px-3 py-3 sm:px-8 sm:py-8">
          <StudentForm
            mode={mode}
            studentId={studentId}
            onPendingChange={guard.onPendingChange}
            onSuccess={handleSuccess}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
