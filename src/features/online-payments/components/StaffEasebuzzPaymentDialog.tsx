"use client";

import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/self-service-format";

type InstallmentOption = {
  id: string;
  name: string;
  outstanding: number;
  studentFeeId: string;
  sequence: number;
};

export function StaffEasebuzzPaymentDialog({
  open,
  onOpenChange,
  schoolSlug,
  student,
  installment,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolSlug: string;
  student: {
    id: string;
    fullName: string | null;
    admissionNo: string;
    enrollmentId?: string;
    phone?: string | null;
  };
  installment: InstallmentOption;
  onSuccess: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [order, setOrder] = useState<{
    orderId: string;
    payUrl: string;
    publicUrl: string;
    amount: number;
  } | null>(null);
  const [status, setStatus] = useState<string>("ACTIVE");

  async function createLink() {
    setCreating(true);
    try {
      const response = await fetch("/api/v1/online-payments/easebuzz/staff/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          studentId: student.id,
          ...(student.enrollmentId ? { studentEnrollmentId: student.enrollmentId } : {}),
          installmentIds: [installment.id],
          amount: installment.outstanding,
          idempotencyKey: crypto.randomUUID(),
          ...(student.phone ? { customerPhone: student.phone } : {}),
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: {
          orderId: string;
          payUrl: string;
          publicUrl: string;
          amount: number;
        };
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to create Easebuzz link.");
      }
      setOrder(result.data);
      setStatus("ACTIVE");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create Easebuzz link.");
    } finally {
      setCreating(false);
    }
  }

  async function verifyOrder() {
    if (!order) return;
    setVerifying(true);
    try {
      const response = await fetch(
        `/api/v1/online-payments/easebuzz/staff/orders/${encodeURIComponent(order.orderId)}/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ schoolSlug }),
        },
      );
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { status: string };
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to verify payment.");
      }
      setStatus(result.data.status);
      if (result.data.status === "PAID") {
        toast.success("Easebuzz payment confirmed and receipt created.");
        onSuccess();
        onOpenChange(false);
      } else {
        toast.info(`Current status: ${result.data.status}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to verify payment.");
    } finally {
      setVerifying(false);
    }
  }

  function copyLink() {
    if (!order) return;
    void navigator.clipboard.writeText(order.publicUrl);
    toast.success("Payment link copied to clipboard.");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Easebuzz Payment Link</DialogTitle>
          <DialogDescription>
            {student.fullName || student.admissionNo} ({student.admissionNo}) · {installment.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-xs font-medium text-muted-foreground">Amount</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatCurrency(order?.amount ?? installment.outstanding)}
            </p>
          </div>

          {!order ? (
            <Button
              onClick={() => void createLink()}
              disabled={creating}
              className="w-full bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90"
            >
              {creating ? <Loader2 className="size-4 animate-spin" /> : null}
              {creating ? "Creating Easebuzz link…" : "Generate Easebuzz Payment Link"}
            </Button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border bg-card p-3 text-xs">
                <p className="font-medium text-muted-foreground">Order ID: {order.orderId}</p>
                <p className="mt-1 break-all text-foreground">{order.publicUrl}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="flex-1" onClick={copyLink}>
                  <Copy className="size-4" />
                  Copy Link
                </Button>
                <Button asChild className="flex-1 bg-brand-accent text-brand-accent-foreground hover:bg-brand-accent/90">
                  <a href={order.payUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-4" />
                    Open Checkout
                  </a>
                </Button>
              </div>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void verifyOrder()}
                disabled={verifying || status === "PAID"}
              >
                {verifying ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : status === "PAID" ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                {verifying ? "Checking Easebuzz…" : "Verify & Post Receipt"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
