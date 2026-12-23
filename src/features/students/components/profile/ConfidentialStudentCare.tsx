"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  History,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

import { CONCERN_CATEGORIES, CONCERN_STATUSES } from "../../confidential-care-policy";

type Concern = {
  id: string;
  category: string;
  observation: string;
  status: string;
  followUpDate: string | null;
  actionNote: string | null;
  createdAt: string;
};

type AuditEntry = {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  createdAt: string;
};

const formatLabel = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());

export function ConfidentialStudentCare({
  studentId,
  schoolSlug,
  canReview,
  active,
}: {
  studentId: string;
  schoolSlug: string;
  canReview: boolean;
  active: boolean;
}) {
  const [category, setCategory] = useState<string>("ATTENDANCE");
  const [observation, setObservation] = useState("");
  const [rows, setRows] = useState<Concern[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(canReview);
  const [error, setError] = useState("");
  const url = "/api/v1/students/" + encodeURIComponent(studentId) + "/care";

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!canReview) return;
      try {
        setLoading(true);
        setError("");
        const response = await fetch(url, {
          cache: "no-store",
          signal,
          headers: { "x-school-slug": schoolSlug },
        });
        const result = await response.json();
        if (signal?.aborted) return;
        if (!response.ok || !result.success) {
          throw new Error("Unable to load confidential records.");
        }
        setRows(result.data.concerns);
        setAudit(result.data.audit ?? []);
        setHasMore(Boolean(result.data.hasMore));
      } catch {
        if (!signal?.aborted) {
          setRows([]);
          setAudit([]);
          setError("Unable to load confidential records. Try again.");
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [canReview, schoolSlug, url],
  );

  useEffect(() => {
    if (!canReview) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      void load(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [canReview, load]);

  async function save(method: "POST" | "PATCH", data: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-school-slug": schoolSlug,
        },
        body: JSON.stringify(data),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error("Unable to save confidential record.");
      }
      toast.success(
        method === "POST" ? "Concern submitted privately." : "Follow-up saved.",
      );
      if (canReview) await load();
      return true;
    } catch {
      toast.error("Unable to save. Check permissions and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const stats = useMemo(() => {
    let open = 0;
    let followUp = 0;
    let resolved = 0;
    for (const row of rows) {
      if (row.status === "RESOLVED") resolved += 1;
      else if (row.status === "FOLLOW_UP") followUp += 1;
      else open += 1;
    }
    return { open, followUp, resolved };
  }, [rows]);

  return (
    <div className="space-y-3.5 print:hidden">
      {/* Restricted Privacy Banner */}
      <section className="premium-card overflow-hidden rounded-2xl border border-primary/20">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#1E3BB5] via-[#2E54E4] to-[#1E3BB5] dark:from-[#6F95FF] dark:via-[#8AA9FF] dark:to-[#6F95FF]" />
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            <div className="flex size-9.5 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary ring-1 ring-inset ring-primary/15">
              <LockKeyhole className="size-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Confidential care record
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  Restricted
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  <ShieldCheck className="size-3 text-primary" />
                  Audit logged
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
                Record observed facts and support provided. Every view and follow-up update is logged for safeguarding accountability.
              </p>
            </div>
          </div>

          {canReview && !loading && !error ? (
            <div className="grid grid-cols-3 gap-2 border-t border-border/70 pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
              <div className="rounded-xl border border-border/75 bg-muted/25 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Open</p>
                <p className="text-sm font-bold tabular-nums text-foreground">{stats.open}</p>
              </div>
              <div className="rounded-xl border border-border/75 bg-muted/25 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Follow-up</p>
                <p className="text-sm font-bold tabular-nums text-primary">{stats.followUp}</p>
              </div>
              <div className="rounded-xl border border-border/75 bg-muted/25 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Resolved</p>
                <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{stats.resolved}</p>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Report a Concern Form */}
      {active ? (
        <form
          className="premium-card overflow-hidden rounded-2xl border border-border/85"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await save("POST", { category, observation: observation.trim() })) {
              setObservation("");
            }
          }}
        >
          <div className="flex items-start gap-3 border-b border-border/75 bg-muted/30 px-4 py-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <ClipboardList className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Report a concern</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Submit a factual observation for private review. Avoid diagnoses, phone numbers, ID numbers, and unnecessary family details.
              </p>
            </div>
          </div>

          <div className="grid gap-3.5 p-4 lg:grid-cols-[240px_minmax(0,1fr)]">
            <label className="grid content-start gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              Concern category
              <Select value={category} onValueChange={setCategory} disabled={busy}>
                <SelectTrigger
                  aria-label="Concern category"
                  className="h-11 rounded-xl bg-background text-sm font-medium normal-case tracking-normal text-foreground sm:h-9"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONCERN_CATEGORIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {formatLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="grid gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
              <span className="flex items-center justify-between">
                <span>Observed facts and support requested</span>
                <span className="font-mono text-[10px] font-medium normal-case tracking-normal tabular-nums text-muted-foreground">
                  {observation.length}/1000
                </span>
              </span>
              <Textarea
                aria-label="Observation"
                value={observation}
                onChange={(event) => setObservation(event.target.value)}
                minLength={3}
                maxLength={1000}
                required
                disabled={busy}
                placeholder="Describe what was observed, when it happened, and what support may be helpful"
                className="min-h-24 rounded-xl bg-background text-sm normal-case tracking-normal text-foreground"
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 border-t border-border/75 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" />
              Visible only to designated safeguarding reviewers
            </p>
            <Button
              type="submit"
              className="h-11 rounded-xl px-4 text-xs font-semibold sm:h-9"
              disabled={busy || observation.trim().length < 3}
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-3.5" />}
              Submit privately
            </Button>
          </div>
        </form>
      ) : null}

      {/* Reviewer Workspace */}
      {canReview ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                Reviewer workspace
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Confidential care history
                </h3>
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {rows.length}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-11 rounded-xl px-3 text-xs font-semibold sm:h-8"
              disabled={loading || busy}
              onClick={() => void load()}
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          {loading ? (
            <div className="space-y-3" role="status" aria-label="Loading confidential records">
              <Skeleton className="h-44 rounded-2xl" />
              <Skeleton className="h-44 rounded-2xl" />
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          ) : !rows.length ? (
            <div className="rounded-2xl border border-dashed border-border/85 bg-card p-8 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-foreground">No concerns recorded</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Private observations will appear here for authorized follow-up.
              </p>
            </div>
          ) : (
            rows.map((row) => (
              <ConcernEditor
                key={row.id + row.status + row.actionNote + row.followUpDate}
                row={row}
                busy={busy}
                save={(data) => save("PATCH", data)}
              />
            ))
          )}

          {hasMore ? (
            <p className="rounded-xl border border-border/70 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
              Showing the latest 100 concerns. Older records remain retained in the audit history.
            </p>
          ) : null}

          {!error && !loading ? (
            <details className="premium-card overflow-hidden rounded-2xl border border-border/85">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-3 font-semibold transition-colors hover:bg-muted/30">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
                  <History className="size-4" />
                </span>
                <span className="flex-1 text-sm text-foreground">Recent private access history</span>
                <Badge variant="outline" className="tabular-nums">
                  {audit.length} event{audit.length === 1 ? "" : "s"}
                </Badge>
              </summary>
              <div className="border-t border-border/75 p-3.5">
                {audit.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No recent access events.</p>
                ) : (
                  <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
                    {audit.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-col gap-0.5 bg-card px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span className="font-semibold text-foreground">
                          {entry.actorName}{" "}
                          <span className="font-normal text-muted-foreground">
                            · {formatLabel(entry.action)}
                          </span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </details>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function ConcernEditor({
  row,
  busy,
  save,
}: {
  row: Concern;
  busy: boolean;
  save: (data: Record<string, unknown>) => Promise<boolean>;
}) {
  const [status, setStatus] = useState(row.status);
  const [date, setDate] = useState(row.followUpDate?.slice(0, 10) ?? "");
  const [note, setNote] = useState(row.actionNote ?? "");
  const statusVariant =
    row.status === "RESOLVED"
      ? "success"
      : row.status === "FOLLOW_UP"
        ? "info"
        : "warning";

  return (
    <form
      className="premium-card overflow-hidden rounded-2xl border border-border/85"
      onSubmit={(event) => {
        event.preventDefault();
        void save({
          concernId: row.id,
          status,
          followUpDate: date || null,
          actionNote: note.trim(),
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex size-7.5 items-center justify-center rounded-lg bg-secondary text-primary">
            <ClipboardList className="size-3.5" />
          </span>
          <Badge variant="outline" className="font-semibold">
            {formatLabel(row.category)}
          </Badge>
          <Badge variant={statusVariant}>{formatLabel(row.status)}</Badge>
        </div>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          Recorded {new Date(row.createdAt).toLocaleDateString("en-IN")}
        </span>
      </div>

      <div className="space-y-3.5 p-4">
        <div className="rounded-xl border border-border/75 bg-muted/25 p-3.5">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
            Observation
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
            {row.observation}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
            Care status
            <Select value={status} onValueChange={setStatus} disabled={busy}>
              <SelectTrigger
                aria-label="Care status"
                className="h-11 rounded-xl bg-background text-sm font-medium normal-case tracking-normal text-foreground sm:h-9"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONCERN_STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {formatLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="grid gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
            Follow-up date
            <Input
              aria-label="Follow-up date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required={status === "FOLLOW_UP"}
              disabled={busy}
              className="h-11 rounded-xl bg-background text-sm font-medium normal-case tracking-normal text-foreground sm:h-9"
            />
          </label>
        </div>

        <label className="grid gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
          Action taken and support plan
          <Textarea
            aria-label="Action taken"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={1000}
            required
            minLength={3}
            disabled={busy}
            placeholder="Record the action taken, owner, and next step"
            className="min-h-22 rounded-xl bg-background text-sm normal-case tracking-normal text-foreground"
          />
        </label>
      </div>

      <div className="flex flex-col gap-3 border-t border-border/75 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarClock className="size-4 text-primary" />
          {status === "FOLLOW_UP"
            ? "A follow-up date is required"
            : "Update the record after a reviewed action"}
        </p>
        <Button
          type="submit"
          className="h-11 rounded-xl px-4 text-xs font-semibold sm:h-9"
          disabled={busy || note.trim().length < 3 || (status === "FOLLOW_UP" && !date)}
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-3.5" />}
          Save follow-up
        </Button>
      </div>
    </form>
  );
}
