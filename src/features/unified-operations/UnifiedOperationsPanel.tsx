"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  IndianRupee,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSchool } from "@/contexts/school-context";
import type { ActionSignal, summarizeReviewChecks } from "./core";

type Payload = {
  schoolSlug: string;
  asOf: string;
  signals: ActionSignal[];
  reviewSummary?: ReturnType<typeof summarizeReviewChecks>;
  financeAllowed: boolean;
  finance: {
    receipts: number;
    collected: number;
    allocationReview: number;
    gatewayReview: number;
    unlinkedPaidOrders: number;
  } | null;
};

const rupee = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

export function UnifiedOperationsPanel({ schoolSlug }: { schoolSlug: string }) {
  const [revision, setRevision] = useState(0);
  const { membership } = useSchool();
  const preferenceKey = `schooldb:priority-filter:${encodeURIComponent(schoolSlug)}:${encodeURIComponent(membership.id)}`;
  const [filter, setFilter] = useState<"all" | "urgent">("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  function changeFilter(value: "all" | "urgent") {
    setFilter(value);
    try {
      localStorage.setItem(preferenceKey, value);
    } catch {
      /* optional preference */
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setFilter(
          localStorage.getItem(preferenceKey) === "urgent" ? "urgent" : "all",
        );
      } catch {
        setFilter("all");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [preferenceKey]);

  const [result, setResult] = useState<{
    revision: number;
    data: Payload | null;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/v1/dashboard/unified", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (
          !response.ok ||
          !payload.success ||
          payload.data.schoolSlug !== schoolSlug
        ) {
          throw Error("Unavailable");
        }
        if (!controller.signal.aborted) {
          setResult({ revision, data: payload.data });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ revision, data: null });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [revision, schoolSlug]);

  const current =
    result?.revision === revision &&
    (!result.data || result.data.schoolSlug === schoolSlug)
      ? result
      : null;
  const signals = current?.data?.signals ?? [];
  const urgentCount = signals.filter((s) => s.severity === "urgent").length;
  const visible =
    filter === "urgent"
      ? signals.filter((s) => s.severity === "urgent")
      : signals;
  const selected = signals.find((s) => s.key === selectedKey);

  return (
    <section
      className="premium-card overflow-hidden rounded-2xl bg-card"
      aria-label="Unified operations review"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/45 px-4 py-3.5 sm:px-5 dark:border-indigo-400/15 dark:bg-indigo-400/5">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-indigo-600 uppercase dark:text-indigo-400">
            Live Signals
          </p>
          <h2 className="mt-0.5 text-base font-bold text-foreground">
            Priority operations review
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Live review signals from enabled workspaces. No automatic changes or
            messages.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          type="button"
          className="h-8 gap-1.5 rounded-xl border-border/80 bg-background text-xs text-muted-foreground hover:text-foreground"
          onClick={() => {
            setSelectedKey(null);
            setRevision((r) => r + 1);
          }}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Reload signals
        </Button>
      </header>

      <div className="space-y-3.5 p-4 sm:p-5">
        {!current ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading current signals…
          </p>
        ) : !current.data ? (
          <p role="alert" className="text-sm text-muted-foreground">
            Review data unavailable. Retry or check permissions.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <p>
                As of {current.data.asOf} (IST). Counts can overlap. Summary
                counts checks, not individual students.
              </p>
            </div>

            {current.data.reviewSummary && (
              <div
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                aria-label="Evidence review coverage"
              >
                <SummaryTile
                  label="Checks clear"
                  value={current.data.reviewSummary.clear}
                  tone="emerald"
                />
                <SummaryTile
                  label="Need review"
                  value={current.data.reviewSummary.attention}
                  tone="amber"
                />
                <SummaryTile
                  label="Priority checks"
                  value={current.data.reviewSummary.urgent}
                  tone="rose"
                />
                <SummaryTile
                  label="Unavailable"
                  value={current.data.reviewSummary.unavailable}
                  tone="slate"
                />
              </div>
            )}

            {current.data.financeAllowed &&
              (current.data.finance ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25">
                      <IndianRupee className="size-3.5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Posted receipts today
                      </p>
                      <p className="text-base font-black tracking-tight tabular-nums text-foreground">
                        {current.data.finance.receipts.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Receipt value today (not bank settlement)
                    </p>
                    <p className="text-base font-black tracking-tight tabular-nums text-foreground">
                      {rupee.format(current.data.finance.collected)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Finance evidence unavailable.
                </p>
              ))}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex rounded-xl border border-border/80 bg-muted/40 p-1"
                role="group"
                aria-label="Review priority"
              >
                <button
                  type="button"
                  aria-pressed={filter === "all"}
                  onClick={() => changeFilter("all")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                    filter === "all"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All signals ({signals.length})
                </button>
                <button
                  type="button"
                  aria-pressed={filter === "urgent"}
                  onClick={() => changeFilter("urgent")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                    filter === "urgent"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Priority only ({urgentCount})
                </button>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                No accessible review signals in this view.
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {visible.map((s) => {
                  const isUrgent = s.severity === "urgent";
                  return (
                    <button
                      type="button"
                      key={s.key}
                      aria-haspopup="dialog"
                      onClick={() => setSelectedKey(s.key)}
                      className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] hover:shadow-sm ${isUrgent ? "border-rose-200/85 bg-rose-50/55 hover:border-rose-300 dark:border-rose-500/20 dark:bg-rose-500/8 dark:hover:border-rose-400/35" : "border-indigo-200/80 bg-indigo-50/45 hover:border-indigo-300 dark:border-indigo-400/20 dark:bg-indigo-400/7 dark:hover:border-indigo-400/35"}`}
                    >
                      <span
                        className={
                          isUrgent
                            ? "flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25"
                            : "flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25"
                        }
                      >
                        {isUrgent ? (
                          <CircleAlert className="size-4" aria-hidden="true" />
                        ) : (
                          <ClipboardCheck
                            className="size-4"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            {s.label}
                          </h3>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-black tabular-nums ${
                              isUrgent
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-indigo-100 text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200"
                            }`}
                          >
                            {s.count ?? "—"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {s.count === null
                            ? "Evidence unavailable. "
                            : isUrgent
                              ? "Priority review · "
                              : ""}
                          {s.description}
                        </p>
                      </div>
                      <ArrowRight
                        className="mt-1 size-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelectedKey(null);
        }}
      >
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{selected?.label ?? "Review details"}</SheetTitle>
            <SheetDescription>
              Current school · read-only evidence
            </SheetDescription>
          </SheetHeader>
          {selected && (
            <>
              <div className="rounded-xl border bg-card p-4">
                <p className="text-sm text-muted-foreground">
                  {selected.count === null
                    ? "Evidence unavailable"
                    : selected.severity === "urgent"
                      ? "Priority review"
                      : "Review signal"}
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums">
                  {selected.count ?? "—"}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {selected.description}
                </p>
              </div>
              <SheetFooter>
                <Button asChild>
                  <Link
                    href={`/${schoolSlug}/${selected.route}`}
                    onClick={() => setSelectedKey(null)}
                  >
                    Open workspace <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "emerald" | "amber" | "rose" | "slate";
}) {
  const styles = {
    emerald:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300",
    amber:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300",
    rose: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300",
    slate:
      "border-border/75 bg-muted/35 text-muted-foreground",
  }[tone];

  return (
    <div className={`rounded-xl border px-3.5 py-2.5 ${styles}`}>
      <p className="text-[11px] font-semibold opacity-90">{label}</p>
      <p className="mt-1 text-xl font-black tracking-tight tabular-nums text-foreground">
        {value.toLocaleString("en-IN")}
      </p>
    </div>
  );
}
