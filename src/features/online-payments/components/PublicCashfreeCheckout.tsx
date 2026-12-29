"use client";

import Script from "next/script";
import { useState } from "react";
import { CreditCard, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/self-service-format";

type CashfreeCheckout = {
  checkout(options: {
    paymentSessionId: string;
    redirectTarget: "_self";
  }): Promise<{ error?: { message?: string } }>;
};

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => CashfreeCheckout;
  }
}

export function PublicCashfreeCheckout({
  schoolName,
  amount,
  paymentSessionId,
  mode,
  orderId,
}: {
  schoolName: string;
  amount: number;
  paymentSessionId: string;
  mode: "sandbox" | "production";
  orderId: string;
}) {
  const [sdkReady, setSdkReady] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openCheckout() {
    if (!window.Cashfree) return;
    setOpening(true);
    setError(null);
    const result = await window.Cashfree({ mode }).checkout({
      paymentSessionId,
      redirectTarget: "_self",
    });
    if (result?.error) {
      setError(result.error.message || "Unable to open secure checkout.");
      setOpening(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,color-mix(in_srgb,var(--primary)_14%,transparent),transparent_38%),linear-gradient(to_bottom,#f8fafc,var(--secondary))] p-4">
      <Script
        src="https://sdk.cashfree.com/js/v3/cashfree.js"
        strategy="afterInteractive"
        onLoad={() => setSdkReady(true)}
      />
      <Card className="w-full max-w-md overflow-hidden border-border bg-card shadow-lg">
        <div className="border-b border-border bg-secondary/45 px-6 py-6 text-foreground">
          <div className="flex items-center justify-between gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CreditCard className="size-5" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" /> Secure payment
            </span>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Fee payment for</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight">{schoolName}</h1>
        </div>
        <CardContent className="p-6">
          <div className="rounded-2xl border border-primary/15 bg-primary/3 p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Amount payable</p>
            <p className="mt-2 text-4xl font-bold tracking-tight text-slate-950">{formatCurrency(amount)}</p>
          </div>
          <Button
            size="xl"
            className="mt-6 w-full bg-primary shadow-[0_12px_28px_color-mix(in_srgb,var(--primary)_24%,transparent)] hover:bg-primary/90"
            disabled={!sdkReady || opening}
            onClick={() => void openCheckout()}
          >
            {opening ? (
              <><LoaderCircle className="size-4 animate-spin" /> Opening checkout…</>
            ) : sdkReady ? (
              <><LockKeyhole className="size-4" /> Pay securely</>
            ) : (
              <><LoaderCircle className="size-4 animate-spin" /> Loading secure checkout…</>
            )}
          </Button>
          {error ? <p className="mt-4 text-center text-sm text-destructive">{error}</p> : null}
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            Your payment is processed by Cashfree. SchoolDB records a receipt only after the payment is verified.
          </p>
          <p className="mt-3 text-center font-mono text-[10px] text-slate-400">{orderId}</p>
        </CardContent>
      </Card>
    </main>
  );
}
