import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  ReceiptIndianRupee,
  TrendingUp,
  WalletCards,
} from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  today: number;
  todayPaymentCount: number;
  thisMonth: number;
  thisMonthPaymentCount: number;
  previousMonth: number;
  thisMonthExpenses: number;
  thisMonthExpenseCount: number;
  netCashFlow: number;
  totalPayable: number;
  outstanding: number;
};

function money(value: number) {
  const hasPaise = Math.round(Math.abs(value) * 100) % 100 !== 0;
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function FeeCollectionCards({
  today,
  todayPaymentCount,
  thisMonth,
  thisMonthPaymentCount,
  previousMonth,
  thisMonthExpenses,
  thisMonthExpenseCount,
  netCashFlow,
  totalPayable,
  outstanding,
}: Props) {
  const monthChange =
    previousMonth > 0
      ? ((thisMonth - previousMonth) / previousMonth) * 100
      : null;
  const collectedTotal = Math.max(0, totalPayable - outstanding);
  const collectionPct =
    totalPayable > 0 ? Math.round((collectedTotal / totalPayable) * 1000) / 10 : 0;

  const cards = [
    {
      title: "Today's Collection",
      value: money(today),
      description: `${todayPaymentCount} ${
        todayPaymentCount === 1 ? "payment" : "payments"
      } received today`,
      icon: CalendarDays,
      ringClass: "ring-primary/15",
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
      badge: null as null | { label: string; tone: string; up?: boolean },
    },
    {
      title: "This Month",
      value: money(thisMonth),
      description: `${thisMonthPaymentCount} ${
        thisMonthPaymentCount === 1 ? "payment" : "payments"
      }${monthChange === null ? " · No prior-month baseline" : " vs last month"}`,
      icon: ReceiptIndianRupee,
      ringClass: "ring-primary/15",
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
      badge:
        monthChange !== null
          ? {
              label: `${monthChange >= 0 ? "+" : ""}${monthChange.toFixed(1)}%`,
              tone:
                monthChange >= 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
              up: monthChange >= 0,
            }
          : null,
    },
    {
      title: "This Month Expenses",
      value: money(thisMonthExpenses),
      description: `${thisMonthExpenseCount} posted ${
        thisMonthExpenseCount === 1 ? "expense" : "expenses"
      }`,
      icon: WalletCards,
      ringClass: "ring-rose-500/15 dark:ring-rose-400/20",
      iconClass:
        "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
      valueClass: "text-rose-600 dark:text-rose-400",
      badge: null,
    },
    {
      title: "Net Cash Flow",
      value: money(netCashFlow),
      description: "Collections less posted expenses",
      icon: TrendingUp,
      ringClass:
        netCashFlow >= 0
          ? "ring-emerald-500/15 dark:ring-emerald-400/20"
          : "ring-rose-500/15 dark:ring-rose-400/20",
      iconClass:
        netCashFlow >= 0
          ? "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300"
          : "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
      valueClass:
        netCashFlow >= 0
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-rose-600 dark:text-rose-400",
      badge: null,
    },
    {
      title: "Total Payable",
      value: money(totalPayable),
      description: `${money(collectedTotal)} collected so far`,
      icon: WalletCards,
      ringClass: "ring-primary/15",
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
      badge:
        totalPayable > 0
          ? {
              label: `${collectionPct}%`,
              tone: "border-primary/20 bg-primary/10 text-primary",
            }
          : null,
    },
    {
      title: "Outstanding",
      value: money(outstanding),
      description: "Amount remaining to collect",
      icon: CircleDollarSign,
      ringClass:
        outstanding > 0
          ? "ring-amber-500/20 dark:ring-amber-400/20"
          : "ring-emerald-500/15 dark:ring-emerald-400/20",
      iconClass:
        outstanding > 0
          ? "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
          : "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
      valueClass:
        outstanding > 0
          ? "text-amber-600 dark:text-amber-400"
          : "text-emerald-600 dark:text-emerald-400",
      badge: null,
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <div
            key={card.title}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-2xl border border-border/70 bg-card px-3.5 py-2.5 shadow-xs ring-1 transition-colors hover:border-primary/25 sm:px-4 sm:py-3",
              card.ringClass,
            )}
          >
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl",
                card.iconClass,
              )}
            >
              <Icon className="size-4" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {card.title}
                </p>
                {card.badge ? (
                  <span
                    className={cn(
                      "hidden shrink-0 items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold leading-none tabular-nums sm:inline-flex",
                      card.badge.tone,
                    )}
                  >
                    {card.badge.up === true ? (
                      <ArrowUpRight className="size-2.5" />
                    ) : card.badge.up === false ? (
                      <ArrowDownRight className="size-2.5" />
                    ) : null}
                    {card.badge.label}
                  </span>
                ) : null}
              </div>
              <p
                className={cn(
                  "mt-0.5 truncate text-lg leading-tight font-bold tracking-tight tabular-nums sm:text-xl",
                  card.valueClass,
                )}
              >
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
                {card.description}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
