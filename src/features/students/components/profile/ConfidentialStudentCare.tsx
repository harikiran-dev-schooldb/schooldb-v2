"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList, History, LoaderCircle, LockKeyhole, RefreshCw, Send, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONCERN_CATEGORIES, CONCERN_STATUSES } from "../../confidential-care-policy";
import { toast } from "sonner";

type Concern = { id: string; category: string; observation: string; status: string; followUpDate: string | null; actionNote: string | null; createdAt: string };
const label = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/^./, letter => letter.toUpperCase());

export function ConfidentialStudentCare({ studentId, schoolSlug, canReview, active }: { studentId: string; schoolSlug: string; canReview: boolean; active: boolean }) {
  const [category, setCategory] = useState<string>("ATTENDANCE");
  const [observation, setObservation] = useState("");
  const [rows, setRows] = useState<Concern[]>([]);
  const [audit, setAudit] = useState<{ id: string; actorName: string; actorRole: string; action: string; createdAt: string }[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(canReview);
  const [error, setError] = useState("");
  const url = "/api/v1/students/" + encodeURIComponent(studentId) + "/care";
  const load = useCallback(async (signal?: AbortSignal) => {
    if (!canReview) return;
    try {
      setLoading(true); setError("");
      const response = await fetch(url, { cache: "no-store", signal, headers: { "x-school-slug": schoolSlug } });
      const result = await response.json();
      if (signal?.aborted) return;
      if (!response.ok || !result.success) throw new Error("Unable to load confidential records.");
      setRows(result.data.concerns); setAudit(result.data.audit ?? []); setHasMore(Boolean(result.data.hasMore));
    } catch {
      if (!signal?.aborted) { setRows([]); setAudit([]); setError("Unable to load confidential records. Try again."); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [canReview, schoolSlug, url]);
  useEffect(() => {
    if (!canReview) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => { void load(controller.signal); }, 0);
    return () => { window.clearTimeout(timeoutId); controller.abort(); };
  }, [canReview, load]);
  async function save(method: "POST" | "PATCH", data: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify(data), cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error("Unable to save confidential record.");
      toast.success(method === "POST" ? "Concern submitted privately." : "Follow-up saved.");
      if (canReview) await load();
      return true;
    } catch { toast.error("Unable to save. Check permissions and try again."); return false; }
    finally { setBusy(false); }
  }
  return <div className="space-y-3.5 print:hidden">
    <section className="premium-card flex items-start gap-3 rounded-2xl border border-border/85 border-l-[3.5px] border-l-amber-500 p-3.5 sm:px-4">
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"><LockKeyhole className="size-4.5" /></div>
      <div>
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold">Confidential care record</h2><Badge variant="warning">Restricted</Badge></div>
        <p className="mt-0.5 max-w-2xl text-xs leading-5 text-muted-foreground">Record observed facts and the support provided. Access and follow-up changes are audit logged for safeguarding accountability.</p>
      </div>
    </section>
    {active && <form className="premium-card overflow-hidden rounded-2xl border border-border/85" onSubmit={async event => {
      event.preventDefault();
      if (await save("POST", { category, observation: observation.trim() })) setObservation("");
    }}>
      <div className="flex items-start gap-3 border-b border-border/75 bg-muted/30 p-3.5 sm:px-4"><div className="grid size-8.5 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><ClipboardList className="size-4" /></div><div><h3 className="text-sm font-semibold">Report a concern</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">Submit a factual observation for private review. Avoid diagnoses, contact numbers, identity documents, and unnecessary family details.</p></div></div>
      <div className="grid gap-3.5 p-3.5 sm:p-4 lg:grid-cols-[240px_minmax(0,1fr)]"><label className="grid content-start gap-2 text-sm font-semibold">Concern category<Select value={category} onValueChange={setCategory} disabled={busy}><SelectTrigger aria-label="Concern category" className="h-11 bg-background sm:h-9"><SelectValue /></SelectTrigger><SelectContent>{CONCERN_CATEGORIES.map(item => <SelectItem key={item} value={item}>{label(item)}</SelectItem>)}</SelectContent></Select></label><label className="grid gap-2 text-sm font-semibold">Observed facts and support requested<Textarea aria-label="Observation" value={observation} onChange={event => setObservation(event.target.value)} minLength={3} maxLength={1000} required disabled={busy} placeholder="Describe what was observed, when it happened, and what support may be helpful" className="min-h-28 bg-background" /><span className="text-right text-[11px] font-normal text-muted-foreground">{observation.length}/1000</span></label></div>
      <div className="flex flex-col gap-3 border-t border-border/75 bg-muted/20 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"><p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" />Visible only to designated reviewers</p><Button type="submit" className="h-11 sm:h-9" disabled={busy || observation.trim().length < 3}>{busy ? <LoaderCircle className="animate-spin" /> : <Send />}Submit privately</Button></div>
    </form>}
    {canReview && <section className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="section-label">Reviewer workspace</p><h3 className="mt-1 text-base font-bold tracking-tight">Confidential care history</h3><p className="mt-0.5 text-xs text-muted-foreground">{rows.length} recent record{rows.length === 1 ? "" : "s"}</p></div><Button variant="outline" size="sm" className="h-11 sm:h-8" disabled={loading || busy} onClick={() => void load()}><RefreshCw className={loading ? "animate-spin" : ""} />Refresh</Button></div>
      {loading ? <div className="space-y-3" role="status" aria-label="Loading confidential records"><Skeleton className="h-36 rounded-2xl" /><Skeleton className="h-36 rounded-2xl" /></div> : error ? <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{error}</div> : !rows.length ? <div className="rounded-2xl border border-dashed border-border/85 bg-card p-8 text-center"><CheckCircle2 className="mx-auto size-8 text-emerald-600 dark:text-emerald-400" /><p className="mt-3 font-bold">No concerns recorded</p><p className="mt-1 text-sm text-muted-foreground">Private observations will appear here for authorized follow-up.</p></div> : rows.map(row => <ConcernEditor key={row.id + row.status + row.actionNote + row.followUpDate} row={row} busy={busy} save={data => save("PATCH", data)} />)}
      {hasMore && <p className="rounded-xl bg-muted/40 px-4 py-3 text-xs text-muted-foreground">Showing the latest 100 concerns. Older records remain retained in the audit history.</p>}
      {!error && !loading && <details className="premium-card overflow-hidden rounded-2xl border border-border/85"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 p-3.5 font-semibold"><span className="grid size-8.5 place-items-center rounded-lg bg-secondary text-primary"><History className="size-4" /></span><span className="flex-1 text-sm">Recent private access history</span><Badge variant="outline">{audit.length} events</Badge></summary><div className="border-t border-border/75 p-3.5">{audit.length === 0 ? <p className="text-sm text-muted-foreground">No recent access events.</p> : <div className="space-y-2">{audit.map(entry => <div key={entry.id} className="flex flex-col gap-1 rounded-xl bg-muted/30 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"><span className="font-medium">{entry.actorName} · {label(entry.action)}</span><span className="text-xs text-muted-foreground">{new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span></div>)}</div>}</div></details>}
    </section>}
  </div>;
}

function ConcernEditor({ row, busy, save }: { row: Concern; busy: boolean; save: (data: Record<string, unknown>) => Promise<boolean> }) {
  const [status, setStatus] = useState(row.status);
  const [date, setDate] = useState(row.followUpDate?.slice(0, 10) ?? "");
  const [note, setNote] = useState(row.actionNote ?? "");
  const statusVariant = row.status === "RESOLVED" ? "success" : row.status === "FOLLOW_UP" ? "info" : "warning";
  return <form className="premium-card overflow-hidden rounded-2xl border border-border/85" onSubmit={event => {
    event.preventDefault(); void save({ concernId: row.id, status, followUpDate: date || null, actionNote: note.trim() });
  }}>
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/75 bg-muted/30 p-3.5 sm:px-4"><div><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{label(row.category)}</Badge><Badge variant={statusVariant}>{label(row.status)}</Badge></div><p className="mt-1.5 text-xs text-muted-foreground">Recorded {new Date(row.createdAt).toLocaleDateString("en-IN")}</p></div><ClipboardList className="size-5 text-primary" /></div>
    <div className="space-y-4 p-3.5 sm:p-4"><div className="rounded-xl border border-border/75 bg-muted/25 p-3.5"><p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">Observation</p><p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6">{row.observation}</p></div><div className="grid gap-3.5 md:grid-cols-2"><label className="grid gap-2 text-sm font-semibold">Care status<Select value={status} onValueChange={setStatus} disabled={busy}><SelectTrigger aria-label="Care status" className="h-11 bg-background sm:h-9"><SelectValue /></SelectTrigger><SelectContent>{CONCERN_STATUSES.map(item => <SelectItem key={item} value={item}>{label(item)}</SelectItem>)}</SelectContent></Select></label><label className="grid gap-2 text-sm font-semibold">Follow-up date<Input aria-label="Follow-up date" type="date" value={date} onChange={event => setDate(event.target.value)} required={status === "FOLLOW_UP"} disabled={busy} className="h-11 bg-background sm:h-9" /></label></div><label className="grid gap-2 text-sm font-semibold">Action taken and support plan<Textarea aria-label="Action taken" value={note} onChange={event => setNote(event.target.value)} maxLength={1000} required minLength={3} disabled={busy} placeholder="Record the action taken, owner, and next step" className="min-h-24 bg-background" /></label></div>
    <div className="flex flex-col gap-3 border-t border-border/75 bg-muted/20 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"><p className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarClock className="size-4" />{status === "FOLLOW_UP" ? "A follow-up date is required" : "Update the record after a reviewed action"}</p><Button type="submit" className="h-11 sm:h-9" disabled={busy || note.trim().length < 3 || (status === "FOLLOW_UP" && !date)}>{busy ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}Save follow-up</Button></div>
  </form>;
}
