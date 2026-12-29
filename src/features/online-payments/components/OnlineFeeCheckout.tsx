"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CreditCard, LockKeyhole, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency, formatDate } from "@/lib/self-service-format";
import { DirectUpiDialog } from "./DirectUpiDialog";
import {
  StudentCashfreeQrDialog,
  type StudentCashfreeOrder,
} from "./StudentCashfreeQrDialog";

type InstallmentOption = {
  id: string;
  name: string;
  category: string;
  dueDate: string;
  outstanding: number;
  studentFeeId: string;
  sequence: number;
};

export function OnlineFeeCheckout({
  schoolSlug,
  studentId,
  admissionNo,
  installments,
  cashfreeAvailable,
  easebuzzAvailable = false,
  directUpi,
}: {
  schoolSlug: string;
  studentId: string;
  admissionNo: string;
  installments: InstallmentOption[];
  cashfreeAvailable: boolean;
  easebuzzAvailable?: boolean;
  directUpi?: {
    upiId: string;
    payeeName: string;
    schoolName: string;
  };
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => installments.map((item) => item.id));
  const [submitting, setSubmitting] = useState(false);
  const [easebuzzSubmitting, setEasebuzzSubmitting] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [upiOpen, setUpiOpen] = useState(false);
  const [order, setOrder] = useState<StudentCashfreeOrder | null>(null);
  const total = useMemo(
    () =>
      installments
        .filter((item) => selected.includes(item.id))
        .reduce((sum, item) => sum + item.outstanding, 0),
    [installments, selected],
  );

  function blockingInstallment(installment: InstallmentOption) {
    return installments
      .filter(
        (candidate) =>
          candidate.studentFeeId === installment.studentFeeId &&
          candidate.sequence < installment.sequence &&
          !selected.includes(candidate.id),
      )
      .sort((a, b) => a.sequence - b.sequence)[0];
  }

  function toggle(id: string, checked: boolean) {
    const installment = installments.find((item) => item.id === id);
    if (!installment) return;

    if (checked && blockingInstallment(installment)) {
      toast.error("Pay earlier installments first.");
      return;
    }

    setOrder(null);
    setSelected((current) => {
      if (checked) return current.includes(id) ? current : [...current, id];

      return current.filter((selectedId) => {
        const selectedInstallment = installments.find(
          (item) => item.id === selectedId,
        );
        return !(
          selectedInstallment?.studentFeeId === installment.studentFeeId &&
          selectedInstallment.sequence >= installment.sequence
        );
      });
    });
  }

  function openDirectUpi() {
    if (!selected.length || total <= 0) {
      toast.error("Select at least one installment.");
      return;
    }
    setUpiOpen(true);
  }

  async function payWithCashfree() {
    if (order) {
      setPaymentOpen(true);
      return;
    }
    if (!selected.length) {
      toast.error("Select at least one installment.");
      return;
    }
    if (!cashfreeAvailable) {
      toast.error("Secure checkout is still loading. Please try again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/online-payments/cashfree/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          studentId,
          installmentIds: selected,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: {
          orderId: string;
          publicUrl: string;
          paymentSessionId: string;
          mode: "sandbox" | "production";
          amount: number;
        };
      };
      if (!response.ok || !result.success || !result.data?.publicUrl) {
        throw new Error(result.message || "Unable to start checkout.");
      }
      setOrder(result.data);
      setPaymentOpen(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  async function payWithEasebuzz() {
    if (!selected.length || total <= 0) {
      toast.error("Select at least one installment.");
      return;
    }
    if (!easebuzzAvailable) {
      toast.error("Easebuzz checkout is not configured.");
      return;
    }

    setEasebuzzSubmitting(true);
    try {
      const response = await fetch("/api/v1/online-payments/easebuzz/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          studentId,
          installmentIds: selected,
          idempotencyKey: crypto.randomUUID(),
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
      if (!response.ok || !result.success || !result.data?.payUrl) {
        throw new Error(result.message || "Unable to start Easebuzz checkout.");
      }
      window.location.assign(result.data.payUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start Easebuzz checkout.");
      setEasebuzzSubmitting(false);
    }
  }

  return (
    <>
      {cashfreeAvailable ? (
        <Script
          src="https://sdk.cashfree.com/js/v3/cashfree.js"
          strategy="afterInteractive"
        />
      ) : null}
      <Card className="overflow-hidden border-primary/20 bg-card shadow-sm">
        <div className="border-b border-border bg-secondary/45 px-5 py-4 text-foreground sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <CreditCard className="size-5" />
              </span>
              <div>
                <p className="text-lg font-bold">Pay fees online</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Select installments and choose an available payment method.</p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" /> School payment options
            </span>
          </div>
        </div>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="divide-y divide-border/70 rounded-2xl border border-border/80 bg-muted/35">
            {installments.map((installment) => {
              const checked = selected.includes(installment.id);
              const blocker = blockingInstallment(installment);
              return (
                <label
                  key={installment.id}
                  className={`flex items-start gap-3 p-4 transition-colors ${blocker ? "cursor-not-allowed bg-muted/60" : "cursor-pointer hover:bg-card"}`}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) => toggle(installment.id, value === true)}
                    aria-label={`Select ${installment.name}`}
                    disabled={Boolean(blocker)}
                    className="mt-0.5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      {installment.name}
                      {blocker ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          Locked
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {installment.category} · Due {formatDate(installment.dueDate)}
                    </span>
                    {blocker ? (
                      <span className="mt-1 block text-xs font-medium text-amber-700 dark:text-amber-300">
                        Pay {blocker.name} first.
                      </span>
                    ) : null}
                  </span>
                  <span className="font-bold tabular-nums text-foreground">
                    {formatCurrency(installment.outstanding)}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-primary/15 bg-primary/[0.035] p-4 dark:border-primary/50 dark:bg-primary/[0.0525] lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Payable now</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">{formatCurrency(total)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <LockKeyhole className="size-3.5" /> Amount is calculated from your fee ledger.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {directUpi ? (
                <Button
                  size="xl"
                  variant="outline"
                  onClick={openDirectUpi}
                  disabled={!selected.length || total <= 0}
                  className="min-w-44 border-emerald-200 bg-card text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-800/60 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                >
                  <Smartphone className="size-4" />
                  Direct UPI
                </Button>
              ) : null}
              {easebuzzAvailable ? (
                <Button
                  size="xl"
                  onClick={() => void payWithEasebuzz()}
                  disabled={!selected.length || total <= 0 || submitting || easebuzzSubmitting}
                  className="min-w-44 bg-brand-accent text-brand-accent-foreground shadow-[0_10px_26px_color-mix(in_srgb,var(--brand-accent)_25%,transparent)] hover:bg-brand-accent/90"
                >
                  <CreditCard className="size-4" />
                  {easebuzzSubmitting ? "Redirecting to Easebuzz…" : "Pay via Easebuzz"}
                </Button>
              ) : null}
              {cashfreeAvailable ? (
                <Button
                  size="xl"
                  onClick={() => void payWithCashfree()}
                  disabled={!selected.length || total <= 0 || submitting || easebuzzSubmitting}
                  className="min-w-44 bg-primary shadow-[0_10px_26px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90"
                >
                  <QrCode className="size-4" />
                  {submitting ? "Creating secure QR…" : "Cashfree UPI / QR"}
                </Button>
              ) : null}
            </div>
          </div>

          <div className="space-y-1 text-xs leading-5 text-muted-foreground">
            {directUpi ? (
              <p>
                Direct UPI sends money to the school UPI account. Enter the UTR after payment so the school can verify it before the fee is marked paid.
              </p>
            ) : null}
            {easebuzzAvailable ? (
              <p>
                Easebuzz supports UPI, cards, and netbanking and updates your fee receipt automatically after payment confirmation.
              </p>
            ) : null}
            {cashfreeAvailable ? (
              <p>
                Cashfree verifies the payment automatically and SchoolDB updates the receipt and fee ledger after confirmation.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {directUpi ? (
        <DirectUpiDialog
          open={upiOpen}
          onOpenChange={setUpiOpen}
          schoolSlug={schoolSlug}
          schoolName={directUpi.schoolName}
          studentId={studentId}
          installmentIds={selected}
          upiId={directUpi.upiId}
          payeeName={directUpi.payeeName}
          admissionNo={admissionNo}
          amount={total}
        />
      ) : null}

      {order ? (
        <StudentCashfreeQrDialog
          key={order.orderId}
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          schoolSlug={schoolSlug}
          studentId={studentId}
          order={order}
          onPaid={() => {
            setPaymentOpen(false);
            setOrder(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
