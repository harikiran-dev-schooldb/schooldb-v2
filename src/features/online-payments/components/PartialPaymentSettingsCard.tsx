"use client";

import { useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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

export function PartialPaymentSettingsCard({
  schoolSlug,
  initialAllowPartialTermPayments,
}: {
  schoolSlug: string;
  initialAllowPartialTermPayments: boolean;
}) {
  const [allowed, setAllowed] = useState(initialAllowPartialTermPayments);
  const [saving, setSaving] = useState(false);

  async function updatePolicy(nextAllowed: boolean) {
    setSaving(true);
    try {
      const response = await fetch("/api/v1/payment-settings/partial-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolSlug,
          allowPartialTermPayments: nextAllowed,
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { allowPartialTermPayments: boolean };
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(
          result.message || "Unable to update partial payment policy.",
        );
      }
      setAllowed(result.data.allowPartialTermPayments);
      toast.success(
        result.message ||
          (result.data.allowPartialTermPayments
            ? "Partial term payments enabled."
            : "Partial term payments disabled."),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update partial payment policy.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockKeyhole className="size-5 text-primary" />
          Partial Term Payment Policy
          <Badge variant="outline" className="ml-auto gap-1 text-[11px] font-medium">
            <ShieldCheck className="size-3" />
            School Admin
          </Badge>
        </CardTitle>
        <CardDescription>
          Control whether term installments can be paid partially. By default, every term must be paid in full across manual collection, Cashfree QR, Easebuzz, Direct UPI, and bulk CSV imports.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-foreground">
                Allow partial term payments
              </p>
              <Badge
                variant={allowed ? "secondary" : "outline"}
                className="text-[11px]"
              >
                {allowed ? "Allowed with remarks" : "Full term only"}
              </Badge>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {allowed
                ? "Staff may accept a partial term amount only after entering remarks (minimum 5 characters) explaining why. Remarks are saved on the receipt and audit log. Settling a previous partial balance in full does not require remarks."
                : "Disabled — every selected term must be paid for its full remaining balance. Existing partial balances can still be settled in full."}
            </p>
          </div>
          <ToggleSwitch
            checked={allowed}
            disabled={saving}
            label="Toggle partial term payments"
            onChange={(next) => void updatePolicy(next)}
          />
        </div>
      </CardContent>
    </Card>
  );
}
