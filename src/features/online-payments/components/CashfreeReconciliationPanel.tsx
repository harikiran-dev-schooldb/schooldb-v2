"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ReconciliationRow = {
  providerOrderId: string;
  providerPaymentId: string | null;
  amount: number;
  status: string;
  failureReason: string | null;
  updatedAt: string;
  refunds: Array<{
    providerRefundId: string;
    amount: number;
    status: string;
    statusDescription: string | null;
    refundArn: string | null;
  }>;
};

export function CashfreeReconciliationPanel({ schoolSlug }: { schoolSlug: string }) {
  const [rows, setRows] = useState<ReconciliationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [fetchingTx, setFetchingTx] = useState(false);
  const [startDate, setStartDate] = useState(() =>
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [liveTx, setLiveTx] = useState<
    Array<{
      cfPaymentId: string | null;
      orderId: string | null;
      amount: number;
      status: string;
      paymentGroup: string | null;
      utr: string | null;
      paymentTime: string | null;
      serviceCharge: number;
      serviceTax: number;
      receiptNo: string | null;
      studentName: string | null;
      admissionNo: string | null;
    }>
  >([]);

  const endpoint = `/api/v1/online-payments/cashfree/staff/reconciliation?schoolSlug=${encodeURIComponent(schoolSlug)}`;
  const load = useCallback(async () => {
    if (!schoolSlug) return;
    setLoading(true);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load Cashfree reconciliation.");
      setRows(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load Cashfree reconciliation.");
    } finally {
      setLoading(false);
    }
  }, [endpoint, schoolSlug]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  async function reconcile() {
    setSyncing(true);
    try {
      const response = await fetch(endpoint, { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Cashfree reconciliation failed.");
      const failed = (result.data as Array<{ success: boolean }>).filter((item) => !item.success).length;
      if (failed) {
        toast.error(`${failed} Cashfree order${failed === 1 ? "" : "s"} still need review.`);
      } else {
        toast.success(result.message);
      }
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Cashfree reconciliation failed.");
    } finally {
      setSyncing(false);
    }
  }

  async function fetchLiveTransactions() {
    setFetchingTx(true);
    try {
      const qs = new URLSearchParams({
        schoolSlug,
        startDate,
        endDate,
      });
      const response = await fetch(
        `/api/v1/online-payments/cashfree/staff/transactions?${qs.toString()}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to fetch Cashfree transactions.");
      }
      setLiveTx(result.data?.transactions ?? []);
      toast.success(`Fetched ${(result.data?.transactions ?? []).length} Cashfree transaction(s).`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to fetch Cashfree transactions.");
    } finally {
      setFetchingTx(false);
    }
  }

  if (!schoolSlug) return null;

  return (
    <Card className="border-amber-200/70 bg-amber-50/30">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="size-4 text-amber-700" />Cashfree reconciliation &amp; live transactions</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Reconcile pending orders or fetch live Cashfree gateway transactions directly.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 w-36" />
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 w-36" />
          <Button type="button" variant="outline" size="sm" disabled={fetchingTx} onClick={() => void fetchLiveTransactions()}>
            {fetchingTx ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Fetch Cashfree
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={loading || syncing} onClick={() => void reconcile()}>
            {loading || syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Reconcile now
          </Button>
        </div>
      </CardHeader>
      {rows.length ? (
        <CardContent className="space-y-2">
          {rows.map((row) => (
            <div key={row.providerOrderId} className="flex flex-col gap-2 rounded-xl border bg-background p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-semibold">{row.providerOrderId}</p>
                <p className="mt-1 text-xs text-muted-foreground">{row.failureReason || row.refunds[0]?.statusDescription || "Awaiting provider confirmation"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">₹{row.amount.toLocaleString("en-IN")}</span>
                <Badge variant="outline">{row.refunds[0] ? `REFUND ${row.refunds[0].status}` : row.status}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      ) : loading ? null : (
        <CardContent><p className="text-sm text-muted-foreground">No Cashfree exceptions require attention.</p></CardContent>
      )}
      {liveTx.length > 0 && (
        <CardContent className="space-y-2 border-t pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Live Cashfree Transactions ({liveTx.length})
          </p>
          <div className="divide-y rounded-xl border bg-card">
            {liveTx.map((tx, idx) => (
              <div key={`${tx.cfPaymentId ?? tx.orderId ?? idx}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {tx.studentName ? `${tx.studentName} (${tx.admissionNo})` : tx.orderId ?? tx.cfPaymentId ?? "Cashfree Tx"}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    CF #{tx.cfPaymentId ?? "—"} · UTR {tx.utr ?? "—"} · {tx.paymentGroup ?? "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">₹{tx.amount.toLocaleString("en-IN")}</span>
                  <Badge variant={tx.status === "SUCCESS" ? "secondary" : "outline"}>{tx.status}</Badge>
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
        </CardContent>
      )}
    </Card>
  );
}
