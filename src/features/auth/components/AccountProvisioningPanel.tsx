"use client";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import { useSchool } from "@/contexts/school-context";

type Overview = { counts: Record<string, number>; missingStudents: number; missingTeachers: number; jobs: { id: string; kind: string; label: string; status: string; attempts: number; message: string | null }[] };
const endpoint = "/api/v1/students/logins/queue";
export function AccountProvisioningPanel() {
  const { school } = useSchool();
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRepair, setConfirmRepair] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try { setData(await api.get<Overview>(endpoint)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load provisioning."); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void refresh(); }, 0); return () => clearTimeout(timer); }, [refresh, school.slug]);
  async function run(action: "PROCESS" | "REPAIR" | "RETRY", id?: string) {
    if (busy) return;
    setBusy(true); setError("");
    try { setData(await api.post<Overview>(endpoint, { action, id })); }
    catch (e) { setError(e instanceof Error ? e.message : "Provisioning request failed."); }
    finally { setBusy(false); }
  }
  return <Card className="premium-card rounded-2xl">
    <CardHeader>
      <CardTitle>Login operations</CardTitle>
      <p className="text-sm text-muted-foreground">Automatic provisioning runs after bulk imports and through scheduled recovery. Existing linked accounts are preserved.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[["READY","Ready"],["PENDING","Queued"],["RUNNING","Processing"],["BLOCKED","Needs attention"],["FAILED","Failed"]].map(([key,label]) => <div key={key} className="rounded-xl border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold tabular-nums">{data ? data.counts[key] ?? 0 : "—"}</p></div>)}
      </div>
      <p className="text-sm text-muted-foreground">Active profiles without a linked Clerk ID: {data?.missingStudents ?? "—"} students · {data?.missingTeachers ?? "—"} teachers (includes queued jobs).</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void run("PROCESS")}>{busy ? "Working…" : "Process next batch"}</Button>
        <Button variant="outline" disabled={busy} onClick={() => setConfirmRepair(true)}>Queue missing accounts</Button>
        <Button variant="outline" disabled={busy} onClick={() => void refresh()}>Refresh</Button>
      </div>
      <div className="max-h-96 overflow-auto rounded-xl border">
        <table className="w-full text-left text-sm"><thead className="sticky top-0 bg-card"><tr><th className="p-3">Account</th><th className="p-3">Status</th><th className="p-3">Details</th><th className="p-3">Action</th></tr></thead>
        <tbody>{data?.jobs.map(job => <tr key={job.id} className="border-t"><td className="p-3"><p className="font-medium">{job.label}</p><p className="text-xs text-muted-foreground">{job.kind}</p></td><td className="p-3">{job.status}</td><td className="p-3 text-xs text-muted-foreground">{job.message ?? "Waiting for processing"} · {job.attempts} attempts</td><td className="p-3">{["FAILED","BLOCKED"].includes(job.status) && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run("RETRY", job.id)}>Retry</Button>}</td></tr>)}</tbody></table>
        {!data?.jobs.length && <p className="p-5 text-center text-sm text-muted-foreground">{data ? "No provisioning jobs yet." : "Loading account status…"}</p>}
      </div>
      <p className="text-xs text-muted-foreground">Showing up to 100 jobs, with blocked and failed accounts first. Counts cover all queue entries in this school.</p>
      <ConfirmDialog
        open={confirmRepair}
        onOpenChange={setConfirmRepair}
        title="Queue missing accounts?"
        description="This queues up to 500 missing student accounts and 500 missing teacher accounts for this school. Existing linked accounts are preserved."
        confirmLabel="Queue accounts"
        tone="primary"
        pending={busy}
        onConfirm={() => {
          setConfirmRepair(false);
          void run("REPAIR");
        }}
      />
    </CardContent>
  </Card>;
}
