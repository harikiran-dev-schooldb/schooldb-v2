"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentFeeHealthBucket } from "@/features/fees/services/fee-student-health.core";
import { cn } from "@/lib/utils";

function formatCurrency(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function termTone(efficiency: number) {
  if (efficiency >= 80) {
    return {
      variant: "success" as const,
      barStyle: "linear-gradient(90deg, #059669 0%, #10B981 100%)",
      pendingColor: "bg-emerald-500/15",
    };
  }
  if (efficiency >= 40) {
    return {
      variant: "warning" as const,
      barStyle: "linear-gradient(90deg, #D97706 0%, #F59E0B 100%)",
      pendingColor: "bg-amber-500/15",
    };
  }
  return {
    variant: "destructive" as const,
    barStyle: "linear-gradient(90deg, #E11D48 0%, #FB7185 100%)",
    pendingColor: "bg-rose-500/15",
  };
}

export function TermCollectionChartCard({
  terms,
  outstandingHref,
  hasYearQuery,
  ledgerHref,
}: {
  terms: StudentFeeHealthBucket[];
  outstandingHref: string;
  hasYearQuery: boolean;
  ledgerHref: string;
}) {
  if (terms.length === 0) return null;

  const totalPayable = terms.reduce((sum, term) => sum + term.totalPayable, 0);
  const totalPaid = terms.reduce((sum, term) => sum + term.totalPaid, 0);
  const totalOutstanding = terms.reduce(
    (sum, term) => sum + term.outstanding,
    0,
  );
  const maxPayable = Math.max(
    1,
    ...terms.map((term) => term.totalPayable),
  );

  return (
    <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Term Breakdown
          </p>
          <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
            Collection by term
          </CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="rounded-full border border-emerald-500/25 bg-emerald-500/[0.06] px-2.5 py-1 font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            Collected: {formatCurrency(totalPaid)}
          </span>
          <span className="rounded-full border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1 font-semibold tabular-nums text-amber-800 dark:text-amber-300">
            Remaining: {formatCurrency(totalOutstanding)}
          </span>
          <Link
            href={ledgerHref}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-primary transition-colors hover:bg-primary/[0.08]"
          >
            Ledger
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between space-y-3 p-4 sm:p-5">
        <div className="space-y-2.5">
          {terms.map((term) => {
            const pct = Math.min(100, Math.max(0, Math.round(term.collectionEfficiency)));
            const tone = termTone(term.collectionEfficiency);
            const scalePct =
              totalPayable > 0
                ? Math.max(12, Math.round((term.totalPayable / maxPayable) * 100))
                : 100;
            const termHref = `${outstandingHref}${hasYearQuery ? "&" : "?"}installmentName=${encodeURIComponent(term.key)}`;

            return (
              <Link
                key={term.key}
                href={termHref}
                className="group block rounded-xl border border-border/75 bg-card p-3.5 transition-colors hover:border-primary/40 hover:bg-primary/[0.02]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-bold text-foreground">
                      {term.label}
                    </span>
                    <Badge variant={tone.variant}>{pct}% collected</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                    <span className="font-bold text-foreground">
                      {formatCurrency(term.totalPaid)}
                    </span>
                    <span className="text-muted-foreground">
                      / {formatCurrency(term.totalPayable)}
                    </span>
                    <span className="hidden text-muted-foreground sm:inline">
                      · {formatCurrency(term.outstanding)} left
                    </span>
                    <ArrowRight
                      className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Proportional term track */}
                <div className="mt-2.5 flex items-center gap-3">
                  <div
                    className={cn(
                      "h-3 overflow-hidden rounded-full transition-all",
                      tone.pendingColor,
                    )}
                    style={{ width: `${scalePct}%` }}
                    role="img"
                    aria-label={`${term.label}: ${pct}% collected (${formatCurrency(term.totalPaid)} of ${formatCurrency(term.totalPayable)})`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: tone.barStyle,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      {term.paidCount} paid
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      {term.partialCount} partial
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-rose-500" aria-hidden="true" />
                      {term.pendingCount} pending
                    </span>
                    {term.waivedCount > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
                        {term.waivedCount} waived
                      </span>
                    ) : null}
                  </div>
                  <span className="font-medium tabular-nums sm:hidden">
                    {formatCurrency(term.outstanding)} left
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <p className="text-[11px] text-muted-foreground">
          Bar length scales relative to the largest term ({formatCurrency(maxPayable)} payable). Click any term to open its pending fee list.
        </p>
      </CardContent>
    </Card>
  );
}
