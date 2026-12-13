"use client";

import { useGuardedDialog } from "@/components/common/forms/useFormNavigationGuard";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AcademicYearForm } from "./AcademicYearForm";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  mode: "create" | "edit";

  academicYearId?: string;
};

export function AcademicYearDialog({
  open,
  onOpenChange,
  mode,
  academicYearId,
}: Props) {
  const guard = useGuardedDialog(onOpenChange);
  return (
    <Dialog open={open} onOpenChange={guard.changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Add Academic Year" : "Edit Academic Year"}
          </DialogTitle>
        </DialogHeader>

        <AcademicYearForm
          mode={mode}
          academicYearId={academicYearId}
          onPendingChange={guard.onPendingChange}
          onSuccess={guard.closeSaved}
        />
      </DialogContent>
    </Dialog>
  );
}
