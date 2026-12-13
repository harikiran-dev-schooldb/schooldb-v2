"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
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
  return <section className="mt-4 space-y-3 rounded-xl border p-3" aria-label="Historical term balances">
    <h4 className="text-sm font-semibold">Historical term balances</h4>
    <p className="text-xs text-muted-foreground">Capture the whole school&apos;s active student balances at term close, then download that fixed record later. Class and date filters above do not apply to captures. No historical dates are inferred or backdated.</p>
    {error ? <p role="alert" className="text-xs text-muted-foreground">{error}</p> : !ready ? <p className="text-xs">Loading captures…</p> : <>
      <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />Confirm capture of current school-wide balances.</label>
      <Button type="button" variant="outline" disabled={!confirmed || busy} onClick={() => void capture()}>Capture current balances</Button>
      <label className="block text-xs">Download status<select className="mt-1 block w-full rounded-lg border bg-background p-2" value={status} onChange={event => setStatus(event.target.value)}><option value="OUTSTANDING">Outstanding</option><option value="PENDING">Unpaid</option><option value="PARTIAL">Partially paid</option><option value="PAID">Paid</option><option value="WAIVED">Waived</option><option value="ALL">All students</option></select></label>
      {snapshots.length === 0 ? <p className="text-xs text-muted-foreground">No historical snapshot has been captured for this term.</p> : snapshots.map(snapshot => <div key={snapshot.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2 text-xs"><span>{new Date(snapshot.capturedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {snapshot.rowCount} students</span><a className="text-primary underline" href={url + "?" + new URLSearchParams({ snapshotId: snapshot.id, status })}>Excel</a></div>)}
    </>}
  </section>;
}
