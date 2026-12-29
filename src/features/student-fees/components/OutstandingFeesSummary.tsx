"use client";

import {
  AlertTriangle,
  CircleDollarSign,
  CreditCard,
  Users,
  WalletCards,
} from "lucide-react";

import type { OutstandingTermSummary } from "@/features/student-fees/types/outstanding-fees";
import { cn } from "@/lib/utils";

type Props = {
  summary: OutstandingTermSummary;
};

function money(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function OutstandingFeesSummary({ summary }: Props) {
  const collectionPct =
    summary.totalPayable > 0
      ? Math.round((summary.totalPaid / summary.totalPayable) * 100)
      : 0;

  const metrics = [
    {
      key: "students",
      label: "Students Due",
      icon: Users,
      value: summary.studentCount.toLocaleString("en-IN"),
      description: `${summary.termCount.toLocaleString("en-IN")} pending term${summary.termCount === 1 ? "" : "s"}`,
      badge:
        summary.overdueTermCount > 0
          ? `${summary.overdueTermCount.toLocaleString("en-IN")} overdue`
          : null,
      badgeClass:
        "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
      iconClass:
        "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary",
      ringClass: "ring-primary/12 dark:ring-primary/15",
      valueClass: "text-foreground",
    },
    {
      key: "payable",
      label: "Total Payable",
      icon: WalletCards,
      value: money(summary.totalPayable),
      description: "Assigned across pending terms",
      badge: null,
      badgeClass: "",
      iconClass:
        "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary",
      ringClass: "ring-primary/12 dark:ring-primary/20",
      valueClass: "text-foreground",
    },
    {
      key: "paid",
      label: "Collected",
      icon: CreditCard,
      value: money(summary.totalPaid),
      description: "Paid on pending terms",
      badge: summary.totalPayable > 0 ? `${collectionPct}%` : null,
      badgeClass:
        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
      iconClass:
        "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
      ringClass: "ring-emerald-500/15 dark:ring-emerald-400/20",
      valueClass: "text-emerald-700 dark:text-emerald-400",
    },
    {
      key: "outstanding",
      label: "Outstanding",
      icon: summary.overdueAmount > 0 ? AlertTriangle : CircleDollarSign,
      value: money(summary.outstanding),
      description:
        summary.overdueAmount > 0
          ? `${money(summary.overdueAmount)} overdue · ${summary.overdueStudentCount.toLocaleString("en-IN")} students`
          : "No overdue balances",
      badge: null,
      badgeClass: "",
      iconClass:
        summary.overdueAmount > 0
          ? "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
          : "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
      ringClass:
        summary.overdueAmount > 0
          ? "ring-amber-500/20 dark:ring-amber-400/20"
          : "ring-emerald-500/15 dark:ring-emerald-400/20",
      valueClass:
        summary.overdueAmount > 0
          ? "text-amber-700 dark:text-amber-400"
          : "text-emerald-700 dark:text-emerald-400",
    },
  ] as const;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;

        return (
          <div
            key={metric.key}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-2xl border border-border/70 bg-card px-3.5 py-2.5 shadow-xs ring-1 transition-colors hover:border-primary/25 sm:px-4 sm:py-3",
              metric.ringClass,
            )}
          >
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl",
                metric.iconClass,
              )}
            >
              <Icon className="size-4" strokeWidth={2} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <p className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {metric.label}
                </p>
                {metric.badge ? (
                  <span
                    className={cn(
                      "hidden shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold leading-none tabular-nums sm:inline-flex",
                      metric.badgeClass,
                    )}
                  >
                    {metric.badge}
                  </span>
                ) : null}
              </div>

              <p
                className={cn(
                  "mt-0.5 truncate text-lg leading-tight font-bold tracking-tight tabular-nums sm:text-xl",
                  metric.valueClass,
                )}
              >
                {metric.value}
              </p>

              <p className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
                {metric.description}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
