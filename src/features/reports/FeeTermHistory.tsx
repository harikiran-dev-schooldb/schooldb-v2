"use client";
import { useEffect, useState } from "react";
import { Archive, CalendarClock, Download, LoaderCircle, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type Snapshot = { id: string; capturedAt: string; rowCount: number };
export function FeeTermHistory({ schoolSlug, academicYearId, termName }: { schoolSlug: string; academicYearId: string; termName: string }) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("OUTSTANDING");
  const [revision, setRevision] = useState(0);
  const url = "/api/v1/reports/" + encodeURIComponent(schoolSlug) + "/fees/term-history";
  useEffect(() => {
    const controller = new AbortController();
    if (!academicYearId || !termName) return;
    void fetch(url + "?" + new URLSearchParams({ academicYearId, termName }), { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error("Historical snapshots require Principal or Super Admin finance access.");
        if (!controller.signal.aborted) { setSnapshots(result.data); setReady(true); setError(""); }
      })
      .catch(error => { if (!controller.signal.aborted) { setError(error instanceof Error ? error.message : "Unable to load historical snapshots."); } });
    return () => controller.abort();
  }, [url, academicYearId, termName, revision]);
  async function capture() {
    if (!ready || !confirmed || busy) return;
    setBusy(true);
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ academicYearId, termName, confirm: true }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Capture failed.");
      setConfirmed(false); setRevision(value => value + 1); toast.success("Current school-wide term balances saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Capture failed."); }
    finally { setBusy(false); }
  }
  if (!academicYearId || !termName) return <p className="mt-3 text-xs text-muted-foreground">Select a specific term to view or capture historical balances.</p>;
  return <section className="premium-card mt-5 overflow-hidden rounded-3xl border border-border/70" aria-label="Historical term balances">
    <div className="flex items-start gap-4 border-b border-border/60 bg-gradient-to-r from-primary/[0.07] via-primary/[0.03] to-transparent p-5 sm:p-6">
      <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary shadow-sm"><Archive className="size-5" /></div>
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold tracking-tight">Historical term balances</h4><Badge variant="info">Audit snapshot</Badge></div><p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">Capture the school-wide balance at term close, then download that fixed record later. Page filters do not alter captures and historical dates are never inferred.</p></div>
    </div>
    <div className="space-y-5 p-5 sm:p-6">
      {error ? <div role="alert" className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div> : !ready ? <div className="space-y-3" role="status" aria-label="Loading historical snapshots"><Skeleton className="h-20 rounded-2xl" /><Skeleton className="h-12 rounded-xl" /></div> : <>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border/70 bg-muted/25 p-4">
            <Checkbox checked={confirmed} disabled={busy} onCheckedChange={value => setConfirmed(value === true)} className="mt-0.5" />
            <span className="text-sm"><span className="block font-semibold">Confirm a current school-wide capture</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Creates a fixed, timestamped record for {termName}. This action does not change student balances.</span></span>
          </label>
          <Button type="button" disabled={!confirmed || busy} onClick={() => void capture()} className="h-full min-h-14 lg:min-h-0">{busy ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}Capture current balances</Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold">Saved snapshots</p><p className="text-xs text-muted-foreground">{snapshots.length} capture{snapshots.length === 1 ? "" : "s"} available for this term</p></div><label className="grid min-w-56 gap-1.5 text-xs font-semibold">Download status<Select value={status} onValueChange={setStatus}><SelectTrigger className="bg-background"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="OUTSTANDING">Outstanding</SelectItem><SelectItem value="PENDING">Unpaid</SelectItem><SelectItem value="PARTIAL">Partially paid</SelectItem><SelectItem value="PAID">Paid</SelectItem><SelectItem value="WAIVED">Waived</SelectItem><SelectItem value="ALL">All students</SelectItem></SelectContent></Select></label></div>
        {snapshots.length === 0 ? <div className="rounded-2xl border border-dashed bg-muted/20 p-7 text-center"><CalendarClock className="mx-auto size-7 text-muted-foreground" /><p className="mt-2 text-sm font-semibold">No snapshots captured yet</p><p className="mt-1 text-xs text-muted-foreground">Confirm the current balance above when this term is ready to close.</p></div> : <div className="grid gap-2">{snapshots.map((snapshot, index) => <div key={snapshot.id} className="group flex flex-col gap-3 rounded-2xl border border-border/70 bg-background p-4 transition hover:border-primary/25 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarClock className="size-4" /></div><div><p className="text-sm font-semibold">{index === 0 ? "Latest capture" : "Saved capture"}</p><p className="text-xs text-muted-foreground">{new Date(snapshot.capturedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {snapshot.rowCount} students</p></div></div><Button asChild variant="outline" size="sm"><a href={url + "?" + new URLSearchParams({ snapshotId: snapshot.id, status })}><Download className="size-4" />Download Excel</a></Button></div>)}</div>}
      </>}
    </div>
  </section>;
}
