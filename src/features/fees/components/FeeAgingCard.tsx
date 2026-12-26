import { Clock3 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Bucket = { count: number; amount: number };

export function FeeAgingCard({
  ageing,
  collectionEfficiency,
}: {
  ageing: Record<"current" | "days31To60" | "days61To90" | "over90", Bucket>;
  collectionEfficiency: number;
}) {
  const rows = [
    {
      key: "current" as const,
      label: "1–30 days",
      tone: "bg-amber-400 dark:bg-amber-400",
      dot: "bg-amber-400",
    },
    {
      key: "days31To60" as const,
      label: "31–60 days",
      tone: "bg-orange-500 dark:bg-orange-400",
      dot: "bg-orange-500",
    },
    {
      key: "days61To90" as const,
      label: "61–90 days",
      tone: "bg-rose-500 dark:bg-rose-400",
      dot: "bg-rose-500",
    },
    {
      key: "over90" as const,
      label: "Over 90 days",
      tone: "bg-red-700 dark:bg-red-500",
      dot: "bg-red-700 dark:bg-red-500",
    },
  ];
  const maximum = Math.max(1, ...rows.map((row) => ageing[row.key].amount));

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
      <CardHeader className="border-b border-border/60 bg-muted/20 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Outstanding fee ageing
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Active-student balances grouped by days overdue.
            </p>
          </div>
          <div className="rounded-xl bg-indigo-500/12 px-3.5 py-2 text-right ring-1 ring-indigo-500/15 dark:bg-indigo-500/20 dark:ring-indigo-400/20">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              Payable value collected
            </p>
            <p className="text-xl font-bold text-indigo-700 tabular-nums dark:text-indigo-200">
              {collectionEfficiency}%
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        {rows.map((row) => {
          const bucket = ageing[row.key];
          return (
            <div key={row.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <Clock3 className="size-3.5 text-muted-foreground" />
                  {row.label}
                </span>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-semibold text-foreground">
                    ₹{bucket.amount.toLocaleString("en-IN")}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {bucket.count}
                  </span>
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${row.tone}`}
                  style={{ width: `${(bucket.amount / maximum) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
