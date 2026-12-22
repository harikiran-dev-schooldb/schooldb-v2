import {
  CalendarDays,
  CircleDollarSign,
  ReceiptIndianRupee,
  TrendingUp,
  WalletCards,
} from "lucide-react";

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
    },
    {
      title: "This Month",
      value: money(thisMonth),
      description: `${thisMonthPaymentCount} ${
        thisMonthPaymentCount === 1 ? "payment" : "payments"
      } · ${
        monthChange === null
          ? "No prior-month baseline"
          : `${monthChange >= 0 ? "+" : ""}${monthChange.toFixed(1)}% vs previous month`
      }`,
      icon: ReceiptIndianRupee,
      ringClass: "ring-primary/15",
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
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
    },
    {
      title: "Net Cash Flow",
      value: money(netCashFlow),
      description: "Collections less posted expenses this month",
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
    },
    {
      title: "Total Payable",
      value: money(totalPayable),
      description: "Net after RTE waivers and concessions",
      icon: WalletCards,
      ringClass: "ring-primary/15",
      iconClass: "bg-primary/10 text-primary",
      valueClass: "text-foreground",
    },
    {
      title: "Outstanding",
      value: money(outstanding),
      description: "Amount still remaining to collect",
      icon: CircleDollarSign,
      ringClass: "ring-amber-500/20 dark:ring-amber-400/20",
      iconClass:
        "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
      valueClass: "text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <div
            key={card.title}
            className={`flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-border/70 bg-card px-3 py-3 shadow-xs ring-1 sm:flex-row sm:items-center sm:gap-3 sm:px-4 ${card.ringClass}`}
          >
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${card.iconClass}`}>
              <Icon className="size-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {card.title}
              </p>
              <p className={`mt-1 break-all text-[clamp(0.95rem,4vw,1.25rem)] leading-tight font-bold tracking-tight tabular-nums sm:break-normal sm:text-xl ${card.valueClass}`}>
                {card.value}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                {card.description}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
