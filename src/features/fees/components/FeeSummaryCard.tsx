import {
  CircleDollarSign,
  ReceiptIndianRupee,
  TrendingDown,
  WalletCards,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  totalAmount: number;
  totalRteWaiver: number;
  totalConcession: number;
  totalPayable: number;
  totalPaid: number;
  outstanding: number;
};

function money(value: number) {
  return `₹${Math.round(Number(value)).toLocaleString("en-IN")}`;
}

export function FeeSummaryCard({
  totalAmount,
  totalRteWaiver,
  totalConcession,
  totalPayable,
  totalPaid,
  outstanding,
}: Props) {
  const collectionPercentage =
    totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 1000) / 10 : 0;

  return (
    <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
      <CardHeader className="border-b border-border/80 bg-card px-5 py-3.5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Fee Waterfall
            </p>
            <CardTitle className="mt-0.5 text-base font-bold tracking-tight">
              Academic Year Summary
            </CardTitle>
          </div>

          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <WalletCards className="size-4.5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/35">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <ReceiptIndianRupee className="size-3.5" />
              </div>
              <span className="text-sm text-muted-foreground">Gross Assigned Fee</span>
            </div>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {money(totalAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/35">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                <TrendingDown className="size-3.5" />
              </div>
              <span className="text-sm text-muted-foreground">RTE Waiver</span>
            </div>
            <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              − {money(totalRteWaiver)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/35">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-lg bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent">
                <TrendingDown className="size-3.5" />
              </div>
              <span className="text-sm text-muted-foreground">Concessions</span>
            </div>
            <span className="text-sm font-semibold tabular-nums text-muted-foreground">
              − {money(totalConcession)}
            </span>
          </div>

          <div className="my-1.5 flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-lg bg-card text-foreground shadow-2xs">
                <WalletCards className="size-3.5" />
              </div>
              <span className="text-sm font-bold text-foreground">Net Payable</span>
            </div>
            <span className="text-sm font-bold tabular-nums text-foreground">
              {money(totalPayable)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/35">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                <ReceiptIndianRupee className="size-3.5" />
              </div>
              <span className="text-sm text-muted-foreground">Collected</span>
            </div>
            <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {money(totalPaid)}
            </span>
          </div>
        </div>

        <div className="space-y-3.5 border-t border-border/70 pt-3.5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                Collection Progress
              </span>
              <span className="font-bold tabular-nums text-primary">
                {collectionPercentage}%
              </span>
            </div>

            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-amber-500/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-brand-accent transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, collectionPercentage))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 dark:border-amber-400/25 dark:bg-amber-500/15">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-300">
                <CircleDollarSign className="size-4.5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Outstanding
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Remaining to collect
                </p>
              </div>
            </div>

            <span className="text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {money(outstanding)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
