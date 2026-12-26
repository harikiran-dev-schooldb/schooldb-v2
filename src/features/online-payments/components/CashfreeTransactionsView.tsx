"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CreditCard, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type CashfreeTx = {
  cfPaymentId: string | null;
  orderId: string | null;
  amount: number;
  status: string;
  paymentGroup: string | null;
  utr: string | null;
  paymentTime: string | null;
  settledAt: string | null;
  settlementUtr: string | null;
  settledAmount: number | null;
  serviceCharge: number;
  serviceTax: number;
  receiptNo: string | null;
  studentName: string | null;
  admissionNo: string | null;
};

export function CashfreeTransactionsView({ schoolSlug }: { schoolSlug: string }) {
  const [startDate, setStartDate] = useState(() =>
    new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<CashfreeTx[]>([]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ schoolSlug, startDate, endDate });
      const res = await fetch(
        `/api/v1/online-payments/cashfree/staff/transactions?${qs.toString()}`,
        { cache: "no-store" },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Unable to fetch Cashfree transactions.");
      }
      setTransactions(json.data?.transactions ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to fetch Cashfree transactions.");
    } finally {
      setLoading(false);
    }
  }, [schoolSlug, startDate, endDate]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ schoolSlug, startDate, endDate });
    void fetch(
      `/api/v1/online-payments/cashfree/staff/transactions?${qs.toString()}`,
      { cache: "no-store" },
    )
      .then(async (res) => ({ res, json: await res.json() }))
      .then(({ res, json }) => {
        if (!active) return;
        if (res.ok && json.success) {
          setTransactions(json.data?.transactions ?? []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [schoolSlug, startDate, endDate]);

  const successRows = transactions.filter(
    (t) => t.status === "SUCCESS" || t.status === "PAID",
  );
  const totalSuccessAmount = successRows.reduce((sum, t) => sum + t.amount, 0);
  const settledCount = successRows.filter((t) => Boolean(t.settledAt)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href={`/${schoolSlug}/fees/payments`}>
            <ArrowLeft className="mr-1.5 size-4" />
            Back to Payment History
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 w-36"
          />
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 w-36"
          />
          <Button
            type="button"
            size="sm"
            disabled={loading}
            onClick={() => void fetchTransactions()}
          >
            {loading ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 size-4" />
            )}
            Fetch Cashfree
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Orders Fetched
            </p>
            <p className="mt-1 text-2xl font-bold">{transactions.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Successful Payments
            </p>
            <p className="mt-1 text-2xl font-bold">
              ₹{totalSuccessAmount.toLocaleString("en-IN")} ({successRows.length})
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Settled
            </p>
            <p className="mt-1 text-2xl font-bold">
              {settledCount} / {successRows.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="size-4 text-primary" />
            Live Cashfree Payments &amp; Settlements
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Fetching live Cashfree transactions...
            </p>
          ) : transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No Cashfree orders found in this date range.
            </p>
          ) : (
            <div className="divide-y rounded-xl border">
              {transactions.map((tx, idx) => (
                <div
                  key={`${tx.cfPaymentId ?? tx.orderId ?? idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {tx.studentName
                        ? `${tx.studentName}${tx.admissionNo ? ` (${tx.admissionNo})` : ""}`
                        : tx.orderId ?? tx.cfPaymentId ?? "Cashfree Tx"}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      CF #{tx.cfPaymentId ?? "—"} · Order {tx.orderId ?? "—"} · UTR {tx.utr ?? "—"} · {tx.paymentGroup ?? "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {tx.status === "SUCCESS" || tx.status === "PAID" ? "Paid" : "Order"}:{" "}
                      {tx.paymentTime
                        ? new Date(tx.paymentTime).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Asia/Kolkata",
                          })
                        : "—"}
                      {tx.settledAt
                        ? ` · Settled: ${new Date(tx.settledAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Asia/Kolkata",
                          })}${tx.settlementUtr ? ` (${tx.settlementUtr})` : ""}`
                        : tx.status === "SUCCESS" || tx.status === "PAID"
                          ? " · Settlement pending"
                          : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">
                      ₹{tx.amount.toLocaleString("en-IN")}
                    </span>
                    <Badge
                      variant={
                        tx.status === "SUCCESS" || tx.status === "PAID"
                          ? "secondary"
                          : "outline"
                      }
                    >
                      {tx.status}
                    </Badge>
                    {tx.receiptNo ? (
                      <Badge variant="outline">Receipt {tx.receiptNo}</Badge>
                    ) : tx.status === "SUCCESS" || tx.status === "PAID" ? (
                      <Badge variant="destructive">Unmatched</Badge>
                    ) : (
                      <Badge variant="outline">No Receipt</Badge>
                    )}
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
