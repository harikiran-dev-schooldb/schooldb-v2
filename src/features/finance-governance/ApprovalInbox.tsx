"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type Entry = {
  kind: string;
  refundStatus: string | null;
  id: string;
  status: string;
  entityLabel: string;
  makerUserId: string;
  amount: number | null;
};

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

const KIND_LABELS: Record<string, string> = {
  FINANCIAL_CONCESSION: "Fee Concession",
  FINANCIAL_REFUND: "Gateway Refund",
  FINANCIAL_PAYMENT_REVERSAL: "Payment Reversal",
  FINANCIAL_EXPENSE: "Expense Posting",
  FINANCIAL_EXPENSE_REVERSAL: "Expense Reversal",
  FINANCIAL_PAYROLL: "Payroll Payment",
  FINANCIAL_EXPORT: "Financial Export",
};

function formatKind(kind: string): string {
  return (
    KIND_LABELS[kind] ??
    kind
      .replace(/^FINANCIAL_/, "")
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(" ")
  );
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "APPROVED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300";
    case "PENDING":
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300";
    case "REJECTED":
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

function formatAmount(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function ApprovalInbox({
  userId,
  canApprove,
  initialRequests,
}: {
  userId: string;
  canApprove: boolean;
  initialRequests: Entry[];
}) {
  const [requests, setRequests] = useState<Entry[]>(initialRequests);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("ALL");

  async function load() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/v1/finance-governance", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load requests.");
      setRequests(
        result.data.requests.map(
          (entry: {
            id: string;
            kind: string;
            status: string;
            entityLabel: string;
            makerUserId: string;
            financialPayload: { concession?: number; amount?: number } | null;
            cashfreeRefunds: { status: string }[];
          }) => ({
            ...entry,
            amount: entry.financialPayload?.concession ?? entry.financialPayload?.amount ?? null,
            refundStatus: entry.cashfreeRefunds[0]?.status ?? null,
          }),
        ),
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRefresh() {
    try {
      await load();
      toast.success("Approval queue refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load requests.");
    }
  }

  async function decide(id: string, decision: string) {
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/finance-governance/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Decision failed.");
      toast.success("Decision recorded.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }

  async function execute(id: string) {
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/finance-governance/${id}/execute`, {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Refund dispatch failed. Reconcile before retrying.");
      }
      toast.success(result.message);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Refund dispatch failed.");
    } finally {
      setBusy(false);
    }
  }

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      ALL: requests.length,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    };
    for (const entry of requests) {
      if (entry.status in result) {
        result[entry.status as StatusFilter] += 1;
      }
    }
    return result;
  }, [requests]);

  const visibleRequests = useMemo(() => {
    if (filter === "ALL") return requests;
    return requests.filter((entry) => entry.status === filter);
  }, [requests, filter]);

  const filterOptions: Array<{ key: StatusFilter; label: string }> = [
    { key: "ALL", label: "All" },
    { key: "PENDING", label: "Pending" },
    { key: "APPROVED", label: "Approved" },
    { key: "REJECTED", label: "Rejected" },
    { key: "CANCELLED", label: "Cancelled" },
  ];

  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
      <CardHeader className="border-b border-border/60 bg-muted/20 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold">Approval queue</CardTitle>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Financial adjustments require an independent school administrator. Manual reversals apply on approval. Approved gateway refunds require dispatch and provider confirmation.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={busy || refreshing}
            onClick={handleRefresh}
          >
            <RefreshCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter approval requests by status">
          {filterOptions.map((option) => {
            const active = filter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(option.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border/70 bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <span>{option.label}</span>
                <span className="rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-bold">
                  {counts[option.key]}
                </span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {visibleRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Inbox className="size-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {requests.length === 0
                ? "No financial approval requests"
                : `No ${filter.toLowerCase()} requests`}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              {requests.length === 0
                ? "Submitted concessions, refunds, reversals, expenses, payroll payments, and export approvals will appear here."
                : "Try switching status filters or refreshing the queue."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {visibleRequests.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="rounded-lg text-[11px] font-semibold">
                      {formatKind(entry.kind)}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`rounded-lg text-[11px] font-semibold ${statusBadgeClass(entry.status)}`}
                    >
                      {entry.status === "APPROVED" ? (
                        <CheckCircle2 className="mr-1 size-3" />
                      ) : entry.status === "PENDING" ? (
                        <Clock className="mr-1 size-3" />
                      ) : entry.status === "REJECTED" ? (
                        <XCircle className="mr-1 size-3" />
                      ) : null}
                      {entry.status}
                    </Badge>
                    {entry.refundStatus ? (
                      <Badge
                        variant="outline"
                        className={`rounded-lg text-[11px] font-semibold ${
                          entry.refundStatus === "FAILED"
                            ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                            : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                        }`}
                      >
                        Refund {entry.refundStatus}
                      </Badge>
                    ) : null}
                  </div>

                  <p className="text-sm font-semibold text-foreground">
                    {entry.entityLabel}
                    {entry.amount !== null ? (
                      <span className="ml-2 font-bold tabular-nums text-primary">
                        {formatAmount(entry.amount)}
                      </span>
                    ) : null}
                  </p>

                  {entry.refundStatus === "FAILED" ? (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      Reconcile the refund with the gateway before further action.
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {entry.kind === "FINANCIAL_REFUND" &&
                  entry.status === "APPROVED" &&
                  entry.refundStatus === "PENDING" ? (
                    <Button
                      size="sm"
                      className="rounded-xl"
                      disabled={busy}
                      onClick={() => execute(entry.id)}
                    >
                      <Send className="size-3.5" />
                      Dispatch / retry approved refund
                    </Button>
                  ) : null}

                  {entry.status === "PENDING" && (canApprove || entry.makerUserId === userId) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      disabled={busy}
                      onClick={() => decide(entry.id, "CANCELLED")}
                    >
                      Cancel pending request
                    </Button>
                  ) : null}

                  {canApprove && entry.makerUserId !== userId && entry.status === "PENDING" ? (
                    <>
                      <Button
                        size="sm"
                        className="rounded-xl"
                        disabled={busy}
                        onClick={() => decide(entry.id, "APPROVED")}
                      >
                        <CheckCircle2 className="size-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                        disabled={busy}
                        onClick={() => decide(entry.id, "REJECTED")}
                      >
                        <XCircle className="size-3.5" />
                        Reject
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
