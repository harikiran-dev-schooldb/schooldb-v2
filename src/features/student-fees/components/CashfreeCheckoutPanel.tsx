"use client";

import Script from "next/script";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  LoaderCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import QRCode from "react-qr-code";

import { Button } from "@/components/ui/button";

export type CashfreeCheckoutOrder = {
  orderId: string;
  publicUrl: string;
  paymentSessionId: string;
  mode: "sandbox" | "production";
  amount: number;
  status: "ACTIVE" | "PAID" | "FAILED" | "EXPIRED" | "REVIEW_REQUIRED";
  feePaymentId?: string | null;
};

type Props = {
  order: CashfreeCheckoutOrder;
  opening: boolean;
  checking: boolean;
  formatMoney: (value: number) => string;
  onSdkReady: () => void;
  onOpenCheckout: () => void;
  onCopyLink: () => void;
  onCheckPayment: () => void;
};

export function CashfreeCheckoutPanel({
  order,
  opening,
  checking,
  formatMoney,
  onSdkReady,
  onOpenCheckout,
  onCopyLink,
  onCheckPayment,
}: Props) {
  return (
    <>
      <Script
        src="https://sdk.cashfree.com/js/v3/cashfree.js"
        strategy="afterInteractive"
        onReady={onSdkReady}
      />
      <section className="space-y-4 rounded-2xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/80 to-card p-5 dark:border-indigo-900/50 dark:from-indigo-950/35">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
            <QrCode className="size-5" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">
              {order.status === "PAID"
                ? "Cashfree payment received"
                : order.status === "REVIEW_REQUIRED"
                  ? "Cashfree payment needs reconciliation"
                  : order.status === "ACTIVE"
                    ? "Cashfree payment ready"
                    : "Cashfree payment not completed"}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.status === "ACTIVE"
                ? "Scan this QR code or open secure checkout on this device. The receipt is created only after Cashfree confirms payment."
                : order.status === "PAID"
                  ? "Cashfree confirmed the payment and SchoolDB created the receipt."
                  : order.status === "REVIEW_REQUIRED"
                    ? "Cashfree reported the payment, but the fee ledger still needs to be reconciled."
                    : "This payment order can no longer be completed."}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-start">
          {order.status === "PAID" ? (
            <div className="flex size-48 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <CheckCircle2 className="size-16" />
            </div>
          ) : order.status !== "ACTIVE" ? (
            <div className="flex size-48 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
              <AlertTriangle className="size-16" />
            </div>
          ) : (
            <div className="shrink-0 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
              <QRCode value={order.publicUrl} size={190} level="M" />
            </div>
          )}

          <div className="w-full space-y-3 sm:pt-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">Amount</span>
              <span className="text-xl font-bold tabular-nums text-foreground">
                {formatMoney(order.amount)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              Secure payment by Cashfree
            </div>
            {order.status === "PAID" ? (
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Payment received and receipt created.
              </p>
            ) : order.status === "ACTIVE" ? (
              <>
                <Button
                  type="button"
                  className="w-full rounded-xl"
                  onClick={onOpenCheckout}
                  disabled={opening}
                >
                  {opening ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Smartphone className="size-4" />
                  )}
                  {opening ? "Opening checkout..." : "Pay on this device"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={onCopyLink}
                  >
                    <Copy className="size-4" /> Copy link
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={onCheckPayment}
                    disabled={checking}
                  >
                    {checking && <LoaderCircle className="size-4 animate-spin" />}
                    Check payment
                  </Button>
                </div>
              </>
            ) : order.status === "REVIEW_REQUIRED" ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
                  Do not collect this payment again. Recheck it after reconciliation.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl"
                  onClick={onCheckPayment}
                  disabled={checking}
                >
                  {checking && <LoaderCircle className="size-4 animate-spin" />}
                  Recheck payment
                </Button>
              </div>
            ) : (
              <p className="text-sm font-medium text-destructive">
                Create a new Cashfree order if payment is still required.
              </p>
            )}
          </div>
        </div>

        <p className="text-center font-mono text-xs text-muted-foreground">
          Order ID: {order.orderId}
        </p>
      </section>
    </>
  );
}
