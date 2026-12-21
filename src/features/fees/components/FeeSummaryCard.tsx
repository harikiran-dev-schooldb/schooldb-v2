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
  return `₹${Number(value).toLocaleString("en-IN")}`;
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
    totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 100) : 0;

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
      <CardHeader className="border-b border-border/60 bg-muted/20 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Fee Summary
            </CardTitle>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Overall fee and collection overview.
            </p>
          </div>

          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <WalletCards className="size-5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5">
        <div className="space-y-1">
          {/* Total Fee */}
          <div className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <ReceiptIndianRupee className="size-4" />
              </div>

              <span className="text-sm text-muted-foreground">Total Fee</span>
            </div>

            <span className="font-semibold tabular-nums">
              {money(totalAmount)}
            </span>
          </div>

          {/* RTE Waiver */}
          <div className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                <TrendingDown className="size-4" />
              </div>

              <span className="text-sm text-muted-foreground">RTE Waiver</span>
            </div>

            <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              − {money(totalRteWaiver)}
            </span>
          </div>

          {/* Concession */}
          <div className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
                <TrendingDown className="size-4" />
              </div>

              <span className="text-sm text-muted-foreground">Concession</span>
            </div>

            <span className="font-semibold text-muted-foreground tabular-nums">
              − {money(totalConcession)}
            </span>
          </div>

          {/* Total Payable */}
          <div className="flex items-center justify-between gap-4 rounded-xl bg-muted/50 px-3 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-background/80 text-foreground shadow-2xs">
                <WalletCards className="size-4" />
              </div>

              <span className="text-sm font-semibold">Total Payable</span>
            </div>

            <span className="font-bold tabular-nums">{money(totalPayable)}</span>
          </div>

          {/* Total Paid */}
          <div className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                <ReceiptIndianRupee className="size-4" />
              </div>

              <span className="text-sm text-muted-foreground">Total Paid</span>
            </div>

            <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
              {money(totalPaid)}
            </span>
          </div>
        </div>

        {/* Collection Progress */}
        <div className="mt-5 border-t border-border/60 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Collection Progress
            </span>

            <span className="text-sm font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
              {collectionPercentage}%
            </span>
          </div>

          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500 transition-all"
              style={{
                width: `${Math.min(collectionPercentage, 100)}%`,
              }}
            />
          </div>
        </div>

        {/* Outstanding */}
        <div className="mt-5 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 dark:border-amber-400/25 dark:bg-amber-500/15">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-300">
              <CircleDollarSign className="size-5" />
            </div>

            <div>
              <p className="text-sm font-semibold text-foreground">
                Outstanding Balance
              </p>

              <p className="mt-0.5 text-xs text-muted-foreground">
                Amount remaining to collect
              </p>
            </div>
          </div>

          <span className="text-lg font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {money(outstanding)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
