import {
  CheckCircle2,
  CircleDollarSign,
  CircleOff,
  Clock3,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  pendingCount: number;
  partialCount: number;
  paidCount: number;
  waivedCount: number;
};

export function InstallmentStatusCard({
  pendingCount,
  partialCount,
  paidCount,
  waivedCount,
}: Props) {
  const totalInstallments =
    pendingCount + partialCount + paidCount + waivedCount;

  const paidPercentage =
    totalInstallments > 0
      ? Math.round((paidCount / totalInstallments) * 100)
      : 0;

  const items = [
    {
      label: "Pending",
      value: pendingCount,
      description: "Awaiting payment",
      icon: Clock3,
      iconClass:
        "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
      valueClass: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Partial",
      value: partialCount,
      description: "Partially paid",
      icon: CircleDollarSign,
      iconClass:
        "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
      valueClass: "text-sky-600 dark:text-sky-400",
    },
    {
      label: "Paid",
      value: paidCount,
      description: "Fully collected",
      icon: CheckCircle2,
      iconClass:
        "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
      valueClass: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Waived",
      value: waivedCount,
      description: "Payment waived",
      icon: CircleOff,
      iconClass: "bg-muted text-muted-foreground",
      valueClass: "text-muted-foreground",
    },
  ];

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
      <CardHeader className="flex flex-col gap-3 border-b border-border/60 bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <CardTitle className="text-base font-bold tracking-tight">
            Installment Status
          </CardTitle>

          <p className="mt-0.5 text-xs text-muted-foreground">
            Breakdown of fee installment statuses (% of installments fully paid).
          </p>
        </div>

        <div className="w-fit rounded-xl bg-indigo-500/12 px-3 py-1.5 text-sm ring-1 ring-indigo-500/15 dark:bg-indigo-500/20 dark:ring-indigo-400/20">
          <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-300">
            {paidPercentage}%
          </span>
          <span className="ml-1.5 text-xs text-muted-foreground">
            of installments fully paid
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="grid sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item, index) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className={`p-5 transition-colors hover:bg-muted/20 ${
                  index < items.length - 1
                    ? "border-b border-border/60 sm:border-r xl:border-b-0"
                    : ""
                } ${index === 1 ? "sm:border-r-0 xl:border-r" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex size-10 items-center justify-center rounded-xl ${item.iconClass}`}
                  >
                    <Icon className="size-5" />
                  </div>

                  <p
                    className={`text-2xl font-bold tracking-tight tabular-nums ${item.valueClass}`}
                  >
                    {item.value.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="mt-4">
                  <p className="text-sm font-semibold text-foreground">
                    {item.label}
                  </p>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-border/60 bg-muted/15 px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total installments
            </p>

            <p className="text-base font-bold tabular-nums">
              {totalInstallments.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
