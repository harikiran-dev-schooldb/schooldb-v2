import {
  Banknote,
  Building2,
  CreditCard,
  Landmark,
  ReceiptIndianRupee,
  Smartphone,
  WalletCards,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  paymentModes: Record<
    string,
    {
      count: number;
      amount: number;
    }
  >;
};

function money(value: number) {
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getModeLabel(mode: string) {
  if (mode === "UPI" || mode === "NEFT" || mode === "RTGS" || mode === "IMPS") {
    return mode;
  }
  return mode
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getModeStyle(mode: string) {
  switch (mode) {
    case "CASH":
      return {
        icon: Banknote,
        badge:
          "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20",
        bar: "bg-gradient-to-r from-brand-accent to-brand-accent",
        hex: "var(--brand-accent)",
      };
    case "UPI":
      return {
        icon: Smartphone,
        badge: "bg-secondary text-primary",
        bar: "bg-primary",
        hex: "var(--primary)",
      };
    case "CARD":
      return {
        icon: CreditCard,
        badge: "bg-secondary text-primary",
        bar: "bg-primary",
        hex: "var(--primary)",
      };
    case "BANK_TRANSFER":
      return {
        icon: Landmark,
        badge: "bg-secondary text-primary",
        bar: "bg-brand-accent",
        hex: "var(--brand-accent)",
      };
    case "CHEQUE":
      return {
        icon: Building2,
        badge: "bg-primary/12 text-primary dark:bg-primary/20",
        bar: "bg-primary/60",
        hex: "var(--primary)",
      };
    case "ONLINE":
      return {
        icon: ReceiptIndianRupee,
        badge: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20",
        bar: "bg-brand-accent",
        hex: "var(--brand-accent)",
      };
    default:
      return {
        icon: WalletCards,
        badge: "bg-muted text-muted-foreground",
        bar: "bg-primary/60",
        hex: "var(--muted-foreground)",
      };
  }
}

export function PaymentModesCard({
  paymentModes,
  eyebrow,
  className,
}: Props & { eyebrow?: string; className?: string }) {
  const modes = Object.entries(paymentModes).sort(
    ([, a], [, b]) => Number(b.amount) - Number(a.amount),
  );

  const totalAmount = modes.reduce(
    (sum, [, value]) => sum + Number(value.amount),
    0,
  );

  const totalPayments = modes.reduce(
    (sum, [, value]) => sum + Number(value.count),
    0,
  );

  return (
    <Card
      className={`flex h-full flex-col overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs ${className ?? ""}`}
    >
      <CardHeader className="border-b border-border/60 bg-card px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            {eyebrow ? (
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                {eyebrow}
              </p>
            ) : null}
            <CardTitle className={eyebrow ? "mt-0.5 text-base font-bold tracking-tight" : "text-base font-bold tracking-tight"}>
              Payment Modes
            </CardTitle>

            <p className="mt-0.5 text-xs text-muted-foreground">
              This month&apos;s collection breakdown by payment method.
            </p>
          </div>

          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary dark:bg-primary/20 dark:text-primary">
            <WalletCards className="size-5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between p-5">
        {modes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ReceiptIndianRupee className="size-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-semibold">No payments recorded</h3>

            <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
              Payment method statistics will appear here after fee collections
              are recorded this month.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {totalAmount > 0 ? (
              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label="Payment mode share this month"
              >
                {modes.map(([mode, value]) => {
                  const amount = Number(value.amount);
                  if (amount <= 0) return null;
                  const pct = (amount / totalAmount) * 100;
                  return (
                    <div
                      key={mode}
                      title={`${getModeLabel(mode)}: ${money(amount)} (${Math.round(pct)}%)`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: getModeStyle(mode).hex,
                      }}
                    />
                  );
                })}
              </div>
            ) : null}

            <div className="space-y-2">
              {modes.map(([mode, value]) => {
              const style = getModeStyle(mode);
              const Icon = style.icon;
              const amount = Number(value.amount);
              const percentage =
                totalAmount > 0 ? Math.round((amount / totalAmount) * 100) : 0;

              return (
                <div
                  key={mode}
                  className="rounded-xl border border-transparent p-3 transition-colors hover:border-border/70 hover:bg-muted/30"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${style.badge}`}
                      >
                        <Icon className="size-4" />
                      </div>

                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          {getModeLabel(mode)}
                        </p>

                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          {value.count}{" "}
                          {value.count === 1 ? "payment" : "payments"}
                          <span className="mx-1">·</span>
                          {percentage}% of collection
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 font-bold tabular-nums">
                      {money(amount)}
                    </p>
                  </div>

                  {/* Payment mode proportion */}
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${style.bar}`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}

            </div>

            {/* Footer summary */}
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4">
              <div>
                <p className="text-sm font-semibold">Total Collections</p>

                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {totalPayments} {totalPayments === 1 ? "payment" : "payments"}{" "}
                  recorded
                </p>
              </div>

              <p className="text-lg font-bold text-primary tabular-nums dark:text-primary">
                {money(totalAmount)}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
