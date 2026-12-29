"use client";

import { useCallback, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/self-service-format";

type EasebuzzTx = {
  id: string;
  orderId: string;
  paymentId: string | null;
  amount: number;
  status: string;
  initiatedBy: string;
  failureReason: string | null;
  paidAt: string | null;
  createdAt: string;
  studentName: string | null;
  admissionNo: string;
  receiptNo: string | null;
  feePaymentId: string | null;
};

function formatDateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function EasebuzzTransactionsView({
  schoolSlug,
  configured,
  initialTransactions,
}: {
  schoolSlug: string;
  configured: boolean;
  initialTransactions: EasebuzzTx[];
}) {
  const [transactions, setTransactions] = useState<EasebuzzTx[]>(initialTransactions);
  const [loading, setLoading] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/v1/online-payments/easebuzz/staff/transactions?schoolSlug=${encodeURIComponent(schoolSlug)}`,
        { cache: "no-store" },
      );
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { transactions: EasebuzzTx[] };
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load Easebuzz transactions.");
      }
      setTransactions(result.data?.transactions ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load Easebuzz transactions.");
    } finally {
      setLoading(false);
    }
  }, [schoolSlug]);

  async function verifyOrder(orderId: string) {
    setVerifyingId(orderId);
    try {
      const response = await fetch(
        `/api/v1/online-payments/easebuzz/staff/orders/${encodeURIComponent(orderId)}/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ schoolSlug }),
        },
      );
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: { status: string };
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to verify Easebuzz order.");
      }
      toast.success(`Order ${orderId}: ${result.data?.status ?? "updated"}`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to verify Easebuzz order.");
    } finally {
      setVerifyingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {!configured ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          Easebuzz credentials (<code>EASEBUZZ_KEY</code> and <code>EASEBUZZ_SALT</code>) are not configured in <code>.env</code> yet.
        </div>
      ) : null}

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-brand-accent" />
              Easebuzz Orders & Settlements
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Track Easebuzz fee orders and manually verify pending transactions.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading Easebuzz transactions…</p>
          ) : transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No Easebuzz transactions recorded yet.
            </p>
          ) : (
            <div className="divide-y rounded-xl border">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {tx.studentName || tx.admissionNo} ({tx.admissionNo})
                      </span>
                      <Badge
                        variant={
                          tx.status === "PAID"
                            ? "default"
                            : tx.status === "FAILED" || tx.status === "EXPIRED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {tx.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Order: {tx.orderId}
                      {tx.paymentId ? ` · Ref: ${tx.paymentId}` : ""}
                      {tx.receiptNo ? ` · Receipt: ${tx.receiptNo}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Created: {formatDateTime(tx.createdAt)}
                      {tx.paidAt ? ` · Paid: ${formatDateTime(tx.paidAt)}` : ""}
                    </p>
                    {tx.failureReason && tx.status !== "PAID" ? (
                      <p className="text-xs text-rose-600">{tx.failureReason}</p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold tabular-nums">
                      {formatCurrency(tx.amount)}
                    </span>
                    {tx.status === "ACTIVE" || tx.status === "CREATED" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void verifyOrder(tx.orderId)}
                        disabled={verifyingId === tx.orderId}
                      >
                        {verifyingId === tx.orderId ? "Checking…" : "Verify"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
