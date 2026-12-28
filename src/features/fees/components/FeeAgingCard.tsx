import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Bucket = { count: number; amount: number };

export function FeeAgingCard({
  ageing,
  collectionEfficiency,
  overdueHref,
}: {
  ageing: Record<"current" | "days31To60" | "days61To90" | "over90", Bucket>;
  collectionEfficiency: number;
  overdueHref?: string;
}) {
  const rows = [
    {
      key: "current" as const,
      label: "1–30 days overdue",
      tone: "bg-amber-400 dark:bg-amber-400",
      dot: "bg-amber-400",
    },
    {
      key: "days31To60" as const,
      label: "31–60 days overdue",
      tone: "bg-orange-500 dark:bg-orange-400",
      dot: "bg-orange-500",
    },
    {
      key: "days61To90" as const,
      label: "61–90 days overdue",
      tone: "bg-rose-500 dark:bg-rose-400",
      dot: "bg-rose-500",
    },
    {
      key: "over90" as const,
      label: "Over 90 days overdue",
      tone: "bg-red-700 dark:bg-red-500",
      dot: "bg-red-700 dark:bg-red-500",
    },
  ];
  const totalOverdue = rows.reduce((sum, row) => sum + ageing[row.key].amount, 0);
  const totalOverdueCount = rows.reduce((sum, row) => sum + ageing[row.key].count, 0);
  const maximum = Math.max(1, ...rows.map((row) => ageing[row.key].amount));

  return (
    <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
      <CardHeader className="border-b border-border/80 bg-card px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Risk &amp; Ageing
            </p>
            <CardTitle className="mt-0.5 text-base font-bold tracking-tight">
              Overdue Fee Ageing
            </CardTitle>
          </div>
          <div className="rounded-xl border border-primary/15 bg-primary/10 px-3 py-1.5 text-right">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-primary">
              Collection Rate
            </p>
            <p className="text-lg leading-tight font-bold tabular-nums text-primary">
              {collectionEfficiency}%
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-3.5">
          {rows.map((row) => {
            const bucket = ageing[row.key];
            const sharePct =
              totalOverdue > 0 ? Math.round((bucket.amount / totalOverdue) * 100) : 0;

            return (
              <div key={row.key}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <span className={`size-2 rounded-full ${row.dot}`} aria-hidden="true" />
                    {row.label}
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-foreground">
                      ₹{Math.round(bucket.amount).toLocaleString("en-IN")}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground">
                      {bucket.count} · {sharePct}%
                    </span>
                  </div>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.tone}`}
                    style={{ width: `${Math.min(100, (bucket.amount / maximum) * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
            <Clock3 className="size-3.5" />
            Total overdue:{" "}
            <strong className="tabular-nums text-foreground">
              ₹{Math.round(totalOverdue).toLocaleString("en-IN")}
            </strong>{" "}
            <span className="tabular-nums">({totalOverdueCount} items)</span>
          </span>
          {overdueHref ? (
            <Link
              href={overdueHref}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Follow up
              <ArrowRight className="size-3.5" />
            </Link>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
