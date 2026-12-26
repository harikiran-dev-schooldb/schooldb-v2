"use client";

import { useState } from "react";
import { CreditCard, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function ToggleSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-emerald-600" : "bg-muted-foreground/30"
      }`}
    >
      <span
        className={`pointer-events-none block size-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function OnlinePaymentGatewaysCard({
  schoolSlug,
  initialCashfreeEnabled,
  initialEasebuzzEnabled,
  cashfreeConfigured,
  easebuzzConfigured,
}: {
  schoolSlug: string;
  initialCashfreeEnabled: boolean;
  initialEasebuzzEnabled: boolean;
  cashfreeConfigured: boolean;
  easebuzzConfigured: boolean;
}) {
  const [cashfreeEnabled, setCashfreeEnabled] = useState(initialCashfreeEnabled);
  const [easebuzzEnabled, setEasebuzzEnabled] = useState(initialEasebuzzEnabled);
  const [saving, setSaving] = useState(false);

  async function updateGateways(nextCashfree: boolean, nextEasebuzz: boolean) {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/payment-settings/online-gateways", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          cashfreeEnabled: nextCashfree,
          easebuzzEnabled: nextEasebuzz,
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { cashfreeEnabled: boolean; easebuzzEnabled: boolean };
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to update online payment settings.");
      }
      setCashfreeEnabled(result.data.cashfreeEnabled);
      setEasebuzzEnabled(result.data.easebuzzEnabled);
      toast.success("Online payment gateway settings updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update online payment settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="size-5 text-primary" />
          Online Payment Gateways
          <Badge variant="outline" className="ml-auto gap-1 text-[11px] font-medium">
            <ShieldCheck className="size-3" />
            Super Admin
          </Badge>
        </CardTitle>
        <CardDescription>
          Turn Cashfree or Easebuzz checkout on or off for this school. Turning a gateway off hides it from both parents and staff fee collection. Direct UPI (₹0 fee) is controlled separately below.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-foreground">Cashfree Payments</p>
              <Badge variant={cashfreeConfigured ? "secondary" : "outline"} className="text-[11px]">
                {cashfreeConfigured ? "Keys configured" : "Not in .env"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {cashfreeEnabled
                ? "Enabled — shown when CASHFREE keys are configured."
                : "Disabled — hidden from student checkout and staff Fee Collection."}
            </p>
          </div>
          <ToggleSwitch
            checked={cashfreeEnabled}
            disabled={saving}
            label="Toggle Cashfree online payments"
            onChange={(next) => void updateGateways(next, easebuzzEnabled)}
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-foreground">Easebuzz Payments</p>
              <Badge variant={easebuzzConfigured ? "secondary" : "outline"} className="text-[11px]">
                {easebuzzConfigured ? "Keys configured" : "Not in .env"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {easebuzzEnabled
                ? "Enabled — shown when EASEBUZZ keys are configured."
                : "Disabled — hidden from student checkout and staff Fee Collection."}
            </p>
          </div>
          <ToggleSwitch
            checked={easebuzzEnabled}
            disabled={saving}
            label="Toggle Easebuzz online payments"
            onChange={(next) => void updateGateways(cashfreeEnabled, next)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
