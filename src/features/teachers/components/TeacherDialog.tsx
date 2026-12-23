"use client";

import { useRouter } from "next/navigation";

import { useGuardedDialog } from "@/components/common/forms/useFormNavigationGuard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { TeacherForm } from "./TeacherForm";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  teacherId?: string;
  onSuccess?: () => void;
};

export function TeacherDialog({
  open,
  onOpenChange,
  mode,
  teacherId,
  onSuccess,
}: Props) {
  const guard = useGuardedDialog(onOpenChange);
  const router = useRouter();
  const isCreate = mode === "create";

  function handleSuccess() {
    guard.closeSaved();
    onSuccess?.();
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={guard.changeOpen}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto rounded-3xl border-border/70 bg-card p-0 shadow-2xl sm:rounded-3xl">
        <DialogHeader className="border-b border-border/60 bg-muted/30 px-4 py-4 sm:px-8">
          <div className="inline-flex w-fit items-center rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Teacher management
          </div>

          <DialogTitle className="mt-3 text-2xl font-bold tracking-tight">
            {isCreate ? "Add a new teacher" : "Edit teacher profile"}
          </DialogTitle>

          <DialogDescription className="max-w-xl text-sm leading-6 text-muted-foreground">
            {isCreate
              ? "Create a staff record with personal, contact, qualification, and workspace access details."
              : "Review and update the teacher's profile, contact details, and module access permissions."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 px-3 py-3 sm:px-8 sm:py-8">
          <TeacherForm
            mode={mode}
            teacherId={teacherId}
            onPendingChange={guard.onPendingChange}
            onSuccess={handleSuccess}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
