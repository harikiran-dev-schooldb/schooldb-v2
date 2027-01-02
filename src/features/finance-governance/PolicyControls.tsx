"use client";

import { useState, type FormEvent } from "react";
import { FileSpreadsheet, ReceiptIndianRupee, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const POLICY_META = {
  CONCESSION: {
    dbKind: "FINANCIAL_CONCESSION",
    title: "Concessions",
    description:
      "Accountants always require approval. Enable this policy to also require School Admin approval at or above the amount.",
    checkboxLabel: "Require School Admin concession approval above threshold",
    Icon: SlidersHorizontal,
  },
  EXPENSE: {
    dbKind: "FINANCIAL_EXPENSE_POLICY",
    title: "Routine expenses",
    description:
      "Default: review every expense. To explicitly authorize routine School Admin postings below a limit, clear the checkbox and set that limit. Accountants and salary expenses still require approval.",
    checkboxLabel: "Always require expense approval",
    Icon: ReceiptIndianRupee,
  },
  EXPORT: {
    dbKind: "FINANCIAL_EXPORT_POLICY",
    title: "Sensitive financial exports",
    description:
      "Require an independent School Admin to approve queued financial reports. Direct financial file exports are disabled while this policy is enabled; ordinary authorized views and family receipts remain available.",
    checkboxLabel: "Require independent financial export approval",
    Icon: FileSpreadsheet,
  },
} as const;

export function PolicyControls({
  policies,
}: {
  policies: { kind: string; enabled: boolean; threshold: string }[];
}) {
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>, kind: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const response = await fetch("/api/v1/finance-governance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          enabled: form.get("enabled") === "on",
          threshold: Number(form.get("threshold")),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Unable to save policy.");
      toast.success("Financial policy saved and audited.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save policy.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
      <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold">Financial approval policy</CardTitle>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Refunds, payment reversals, expense reversals, salary expenses, and payroll payments always require an independent approver. These controls cannot grant self-approval or privacy authority.
            </p>
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid gap-4 p-5 lg:grid-cols-3">
        {(["CONCESSION", "EXPENSE", "EXPORT"] as const).map((kind) => {
          const meta = POLICY_META[kind];
          const Icon = meta.Icon;
          const current = policies.find((row) => row.kind === meta.dbKind);
          return (
            <form
              key={kind}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-background/60 p-4"
              onSubmit={(event) => save(event, kind)}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{meta.title}</h3>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">{meta.description}</p>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/60 bg-card p-3 text-xs font-medium leading-snug text-foreground">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={current?.enabled ?? kind === "EXPENSE"}
                    className="mt-0.5 size-4 rounded border-input accent-primary"
                  />
                  <span>{meta.checkboxLabel}</span>
                </label>

                <label className={kind === "EXPORT" ? "hidden" : "grid gap-1.5 text-xs font-semibold text-muted-foreground"}>
                  Threshold amount (₹)
                  <Input
                    name="threshold"
                    type="number"
                    step="0.01"
                    min="0"
                    max="99999999.99"
                    defaultValue={current?.threshold ?? "0"}
                    className="h-9 rounded-xl bg-card text-sm font-normal"
                    required
                  />
                </label>
              </div>

              <Button disabled={busy} type="submit" size="sm" className="w-full rounded-xl">
                Save audited policy
              </Button>
            </form>
          );
        })}
      </CardContent>
    </Card>
  );
}
