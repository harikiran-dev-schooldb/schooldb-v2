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
  return <section className="premium-card mt-5 overflow-hidden rounded-2xl border border-border/75" aria-label="Historical term balances">
    <div className="flex items-start gap-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.07] via-primary/[0.03] to-transparent p-4">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Archive className="size-4" /></div>
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-bold tracking-tight">Historical term balances</h4><Badge variant="info" className="text-[10px]">Audit snapshot</Badge></div><p className="mt-1 text-xs leading-5 text-muted-foreground">Capture the school-wide balance at term close, then download that fixed record later.</p></div>
    </div>
    <div className="space-y-4 p-4">
      {error ? <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</div> : !ready ? <div className="space-y-2.5" role="status" aria-label="Loading historical snapshots"><Skeleton className="h-16 rounded-xl" /><Skeleton className="h-10 rounded-xl" /></div> : <>
        <div className="space-y-2.5">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-muted/25 p-3">
            <Checkbox checked={confirmed} disabled={busy} onCheckedChange={value => setConfirmed(value === true)} className="mt-0.5" />
            <span className="text-xs"><span className="block font-semibold text-foreground">Confirm a current school-wide capture</span><span className="mt-0.5 block leading-4 text-muted-foreground">Creates a fixed, timestamped record for {termName}.</span></span>
          </label>
          <Button type="button" disabled={!confirmed || busy} onClick={() => void capture()} className="h-10 w-full rounded-xl text-xs font-semibold">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}Capture current balances</Button>
        </div>
        <div className="space-y-2"><div><p className="text-xs font-bold">Saved snapshots</p><p className="text-[11px] text-muted-foreground">{snapshots.length} capture{snapshots.length === 1 ? "" : "s"} available for this term</p></div><label className="grid gap-1 text-[11px] font-semibold">Download status<Select value={status} onValueChange={setStatus}><SelectTrigger className="h-9 bg-card text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="OUTSTANDING">Outstanding</SelectItem><SelectItem value="PENDING">Unpaid</SelectItem><SelectItem value="PARTIAL">Partially paid</SelectItem><SelectItem value="PAID">Paid</SelectItem><SelectItem value="WAIVED">Waived</SelectItem><SelectItem value="ALL">All students</SelectItem></SelectContent></Select></label></div>
        {snapshots.length === 0 ? <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-center"><CalendarClock className="mx-auto size-6 text-muted-foreground" /><p className="mt-1.5 text-xs font-semibold">No snapshots captured yet</p><p className="mt-0.5 text-[11px] text-muted-foreground">Confirm above when this term is ready to close.</p></div> : <div className="space-y-2">{snapshots.map((snapshot, index) => <div key={snapshot.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-background p-3 transition hover:border-primary/25"><div className="flex min-w-0 items-center gap-2.5"><div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><CalendarClock className="size-3.5" /></div><div className="min-w-0"><p className="truncate text-xs font-semibold">{index === 0 ? "Latest capture" : "Saved capture"}</p><p className="truncate text-[11px] text-muted-foreground">{new Date(snapshot.capturedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {snapshot.rowCount} students</p></div></div><Button asChild variant="outline" size="sm" className="h-8 rounded-lg px-2.5 text-xs"><a href={url + "?" + new URLSearchParams({ snapshotId: snapshot.id, status })}><Download className="size-3.5" />Excel</a></Button></div>)}</div>}
      </>}
    </div>
  </section>;
}
