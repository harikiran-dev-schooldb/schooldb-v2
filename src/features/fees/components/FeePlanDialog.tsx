"use client";

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FeePlanForm } from "./FeePlanForm";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  feePlanId?: string;
};

export function FeePlanDialog({ open, onOpenChange, mode, feePlanId }: Props) {
  const [pending, setPending] = useState(false);
  function changeOpen(next: boolean) {
    if (!next && pending && !window.confirm("Discard unsaved fee plan changes?")) return;
    if (!next) setPending(false);
    onOpenChange(next);
  }
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Add Fee Plan" : "Edit Fee Plan"}
          </DialogTitle>
        </DialogHeader>

        <FeePlanForm
          mode={mode}
          feePlanId={feePlanId}
          onPendingChange={setPending}
          onSuccess={() => { setPending(false); onOpenChange(false); }}
        />
      </DialogContent>
    </Dialog>
  );
}
