"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { FeeReminderFilters } from "../services/fee-reminder.service";
import {
  buildWhatsAppDeepLink,
  formatOverdueRecoveryMessage,
  type OverdueRecoveryPayload,
  type RecoveryTone,
} from "../whatsapp-recovery";
import { loadOverdueWhatsAppRecoveryAction } from "../whatsapp-recovery.actions";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const TONE_OPTIONS: { id: RecoveryTone; label: string }[] = [
  { id: "POLITE", label: "Polite" },
  { id: "FIRM", label: "Firm" },
  { id: "URGENT", label: "Urgent" },
];

export function OverdueWhatsAppRecoveryButton({
  schoolSlug,
  filters,
}: {
  schoolSlug: string;
  filters: FeeReminderFilters;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<OverdueRecoveryPayload | null>(null);
  const [tone, setTone] = useState<RecoveryTone>("POLITE");
  const [query, setQuery] = useState("");
  const [sentIds, setSentIds] = useState<Set<string>>(() => new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function openRecovery() {
    try {
      setLoading(true);
      const data = await loadOverdueWhatsAppRecoveryAction(schoolSlug, filters);
      setPayload(data);
      if (data.totalFamilies === 0) {
        toast.info("No overdue fees found for the current filters.");
        return;
      }
      setSentIds(new Set());
      setQuery("");
      setOpen(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to load overdue WhatsApp recovery queue.",
      );
    } finally {
      setLoading(false);
    }
  }

  const filteredItems = useMemo(() => {
    if (!payload) return [];
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return payload.items;
    return payload.items.filter(
      (item) =>
        item.studentName.toLowerCase().includes(trimmed) ||
        item.admissionNo.toLowerCase().includes(trimmed) ||
        item.classSection.toLowerCase().includes(trimmed),
    );
  }, [payload, query]);

  async function copyMessage(studentId: string, message: string) {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(studentId);
      toast.success("Recovery message copied.");
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Could not copy message.");
    }
  }

  function markSent(studentId: string) {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(studentId);
      return next;
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => void openRecovery()}
        disabled={loading}
        className="h-11 rounded-xl border-emerald-300 bg-emerald-50/70 px-4 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/70"
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <MessageCircle className="size-4" />
        )}
        {loading ? "Loading queue…" : "WhatsApp recovery"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88vh] max-w-3xl flex-col overflow-hidden p-0">
          <DialogHeader className="border-b border-border/70 px-6 pb-4 pt-5">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <MessageCircle className="size-5 text-emerald-600" />
              Smart Overdue Fee WhatsApp Recovery
            </DialogTitle>
            <DialogDescription>
              Zero-cost pre-filled WhatsApp messages sorted by highest overdue
              balance. No Meta template fees required.
            </DialogDescription>
          </DialogHeader>

          {payload && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/25 px-6 py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="secondary" className="tabular-nums">
                  {payload.totalFamilies} families
                </Badge>
                <Badge variant="outline" className="tabular-nums">
                  {currency.format(payload.totalOutstanding)} overdue
                </Badge>
                {sentIds.size > 0 && (
                  <Badge className="bg-emerald-600 text-white tabular-nums">
                    {sentIds.size} opened
                  </Badge>
                )}
                {payload.directUpiId && (
                  <Badge
                    variant="outline"
                    className="border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
                  >
                    Direct UPI included
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-border/80 bg-card p-1">
                {TONE_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTone(option.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      tone === option.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-b border-border/60 px-6 py-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by student name, admission no, or class…"
                className="h-9 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-6 py-4">
            {filteredItems.map((item) => {
              const message = formatOverdueRecoveryMessage({
                schoolName: payload?.schoolName ?? "School",
                directUpiId: payload?.directUpiId ?? null,
                item,
                tone,
              });
              const waLink = buildWhatsAppDeepLink(item.phone, message);
              const isSent = sentIds.has(item.studentId);

              return (
                <div
                  key={item.studentId}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isSent
                      ? "border-emerald-200 bg-emerald-50/35 dark:border-emerald-900/60 dark:bg-emerald-950/15"
                      : "border-border/80 bg-card"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {item.studentName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {item.admissionNo} · {item.classSection}
                        </span>
                        {isSent && (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 text-[11px] text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
                          >
                            <Check className="mr-1 size-3" />
                            Opened
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.installmentCount} overdue installment
                        {item.installmentCount === 1 ? "" : "s"} · oldest due{" "}
                        {item.oldestDueDate} ({item.daysOverdue}d overdue)
                        {item.phone ? ` · ${item.phone}` : " · No phone on file"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold tabular-nums text-foreground">
                        {currency.format(item.outstandingAmount)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => void copyMessage(item.studentId, message)}
                      >
                        {copiedId === item.studentId ? (
                          <Check className="mr-1 size-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1 size-3.5" />
                        )}
                        Copy
                      </Button>
                      {waLink ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700"
                          asChild
                        >
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => markSent(item.studentId)}
                          >
                            <ExternalLink className="mr-1 size-3.5" />
                            Open WhatsApp
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-[11px]">
                          No valid phone
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredItems.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No overdue students match your search.
              </p>
            )}
            {payload?.truncated && (
              <p className="pt-2 text-center text-xs text-muted-foreground">
                Showing top 100 highest overdue families. Narrow by class or
                section to see the rest.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
