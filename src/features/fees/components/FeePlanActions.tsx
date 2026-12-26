"use client";

import { Check, Eye, Pencil, Play, X, Users } from "lucide-react";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ActionMenu } from "@/components/common/actions/ActionMenu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { toast } from "sonner";
import { useState } from "react";
import { refreshTable } from "@/lib/table-event";
import { FeeInstallmentsDialog } from "./FeeInstallmentsDialog";
import { FeePlanDialog } from "./FeePlanDialog";

type Props = {
  feePlanId: string;
  active: boolean;
  feePlanName: string;
};

export function FeePlanActions({ feePlanId, active, feePlanName }: Props) {
  const [installmentsOpen, setInstallmentsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  async function changeStatus(nextActive: boolean) {
    const response = await fetch(`/api/v1/fee-plans/${feePlanId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        active: nextActive,
      }),
    });

    const result = await response.json();

    if (!result.success) {
      toast.error(result.message);
      return;
    }

    toast.success(nextActive ? "Fee plan activated." : "Fee plan deactivated.");

    refreshTable("fee-plans");
  }

  async function generateInstallments() {
    const response = await fetch(
      `/api/v1/fee-plans/${feePlanId}/installments/generate`,
      {
        method: "POST",
      },
    );

    const result = await response.json();

    if (!result.success) {
      toast.error(result.message);
      return;
    }

    const results = result.data?.results ?? [];

    const generated = results.filter(
      (item: { status: string }) => item.status === "GENERATED",
    );

    const existing = results.filter(
      (item: { status: string }) => item.status === "EXISTS",
    );

    if (generated.length > 0) {
      toast.success("Fee installments generated successfully.");
    } else if (existing.length > 0) {
      toast.success("Fee installments already exist.");
    } else {
      toast.success("Fee installment generation completed.");
    }

    refreshTable("fee-plans");
  }

  async function applyToStudents() {
    try {
      setApplying(true);
      const response = await fetch(`/api/v1/fee-plans/${feePlanId}/apply`, {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        toast.error(result.message || "Failed to apply fee plan.");
        return;
      }

      const data = result.data as {
        created: number;
        existing: number;
        failed: number;
        rteWaived?: number;
      };
      const rteWaived = data.rteWaived ?? 0;

      toast.success(
        `Applied successfully. Created: ${data.created}, Existing: ${data.existing}, RTE waived: ${rteWaived}.`,
      );

      if (data.failed > 0) {
        toast.warning(`${data.failed} student fee assignments failed.`);
      }

      setApplyOpen(false);
      refreshTable("fee-plans", "student-fees");
    } catch {
      toast.error("Failed to apply fee plan.");
    } finally {
      setApplying(false);
    }
  }

  return (
    <>
      <ActionMenu label={`Actions for ${feePlanName}`}>
        <DropdownMenuItem onClick={() => setEditOpen(true)}>
          <Pencil className="mr-2 h-4 w-4" />
          Edit
        </DropdownMenuItem>

        <DropdownMenuItem onClick={generateInstallments}>
          <Play className="mr-2 h-4 w-4" />
          Generate Installments
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => setApplyOpen(true)}>
          <Users className="mr-2 h-4 w-4" />
          Apply to Students
        </DropdownMenuItem>

        {active ? (
          <DropdownMenuItem onClick={() => changeStatus(false)}>
            <X className="mr-2 h-4 w-4" />
            Deactivate
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => changeStatus(true)}>
            <Check className="mr-2 h-4 w-4" />
            Activate
          </DropdownMenuItem>
        )}

        <DropdownMenuItem onClick={() => setInstallmentsOpen(true)}>
          <Eye className="mr-2 h-4 w-4" />
          View Installments
        </DropdownMenuItem>
      </ActionMenu>

      <AlertDialog open={applyOpen} onOpenChange={setApplyOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply “{feePlanName}” to students?</AlertDialogTitle>
            <AlertDialogDescription>
              This assigns the fee plan to eligible active students in its
              academic year and selected classes. RTE students will receive a
              full RTE waiver, and existing assignments will not be duplicated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={applying}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={applying}
              onClick={(event) => {
                event.preventDefault();
                void applyToStudents();
              }}
            >
              {applying ? "Applying…" : "Apply to Students"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <FeeInstallmentsDialog
        open={installmentsOpen}
        onOpenChange={setInstallmentsOpen}
        feePlanId={feePlanId}
        feePlanName={feePlanName}
      />

      <FeePlanDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        mode="edit"
        feePlanId={feePlanId}
      />
    </>
  );
}
