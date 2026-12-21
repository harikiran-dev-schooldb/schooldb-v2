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
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

function getModeLabel(mode: string) {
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
          "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
        bar: "from-emerald-500 to-teal-500",
      };
    case "UPI":
      return {
        icon: Smartphone,
        badge:
          "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
        bar: "from-indigo-500 to-violet-500",
      };
    case "CARD":
      return {
        icon: CreditCard,
        badge:
          "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
        bar: "from-violet-500 to-fuchsia-500",
      };
    case "BANK_TRANSFER":
      return {
        icon: Landmark,
        badge:
          "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
        bar: "from-sky-500 to-indigo-500",
      };
    case "CHEQUE":
      return {
        icon: Building2,
        badge:
          "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
        bar: "from-amber-500 to-orange-500",
      };
    case "ONLINE":
      return {
        icon: ReceiptIndianRupee,
        badge:
          "bg-teal-500/12 text-teal-600 dark:bg-teal-500/20 dark:text-teal-300",
        bar: "from-teal-500 to-emerald-500",
      };
    default:
      return {
        icon: WalletCards,
        badge: "bg-muted text-muted-foreground",
        bar: "from-indigo-500 to-sky-500",
      };
  }
}

export function PaymentModesCard({ paymentModes }: Props) {
  const modes = Object.entries(paymentModes);

  const totalAmount = modes.reduce(
    (sum, [, value]) => sum + Number(value.amount),
    0,
  );

  const totalPayments = modes.reduce(
    (sum, [, value]) => sum + Number(value.count),
    0,
  );

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
      <CardHeader className="border-b border-border/60 bg-muted/20 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-bold tracking-tight">
              Payment Modes
            </CardTitle>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Collection breakdown by payment method.
            </p>
          </div>

          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <WalletCards className="size-5" />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5">
        {modes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ReceiptIndianRupee className="size-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-semibold">No payments recorded</h3>

            <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
              Payment method statistics will appear here after fee collections
              are recorded.
            </p>
          </div>
        ) : (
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
                      className={`h-full rounded-full bg-gradient-to-r transition-all ${style.bar}`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Footer summary */}
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4">
              <div>
                <p className="text-sm font-semibold">Total Collections</p>

                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {totalPayments} {totalPayments === 1 ? "payment" : "payments"}{" "}
                  recorded
                </p>
              </div>

              <p className="text-lg font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                {money(totalAmount)}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
