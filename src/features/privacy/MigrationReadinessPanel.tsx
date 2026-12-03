"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Gauge, LoaderCircle, LockKeyhole, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MigrationCounts, MigrationModule } from "./migration-readiness-core";

type Report = { rows: MigrationModule[]; coverage: MigrationCounts & { percent: number | null }; gates: { vaultActive: boolean; verifiedRecoveries: number; approvedDevices: number; rotationPending: boolean; emailFallbackReady: boolean }; blockers: string[]; cutoverReady: false };

function Gate({ label, ready, detail }: { label: string; ready: boolean; detail: string }) {
  return <div className="flex items-start gap-3 rounded-xl border bg-background p-3"><span className={ready ? "mt-0.5 text-emerald-600" : "mt-0.5 text-amber-600"}>{ready ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}</span><div><p className="text-sm font-semibold">{label}</p><p className="mt-0.5 text-xs leading-5 text-muted-foreground">{detail}</p></div></div>;
}

export function MigrationReadinessPanel({ schoolSlug, canRecordReview }: { schoolSlug: string; canRecordReview: boolean }) {
  const [data, setData] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);

  async function recordReview() {
    setBusy(true); setReceipt(null);
    try {
      const response = await fetch("/api/v1/privacy-policy/migration-readiness", { method: "POST", headers: { "x-school-slug": schoolSlug, "Content-Type": "application/json" }, body: JSON.stringify({ action: "REVIEW_ONLY", acknowledgeNoDeletion: true }), cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Review could not be recorded.");
      setData(body.data.report); setReceipt(body.data.receiptId); setAcknowledged(false); toast.success("Preflight review recorded. Cutover remains locked.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Review failed."); }
    finally { setBusy(false); }
  }

  async function refresh() {
    setBusy(true); setReceipt(null); setAcknowledged(false);
    try {
      const response = await fetch("/api/v1/privacy-policy/migration-readiness", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Readiness scan failed.");
      setData(body.data);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Readiness scan failed."); }
    finally { setBusy(false); }
  }

  const percent = data?.coverage.percent ?? 0;

  return <Card className="overflow-hidden border-border/70 shadow-sm">
    <CardHeader className="border-b bg-muted/15 sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-5"><div className="space-y-1.5"><div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600"><Gauge className="size-4" /></span><CardTitle>Verified migration readiness</CardTitle></div><CardDescription className="max-w-3xl">Revision-bound coverage for encrypted copies across tracked school contact modules. No contact values or keys are displayed.</CardDescription></div><Button className="mt-3 shrink-0 sm:mt-0" variant="outline" disabled={busy} onClick={() => void refresh()}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}{busy ? "Refreshing…" : data ? "Refresh report" : "Run readiness report"}</Button></CardHeader>
    <CardContent className="p-0">
      {!data ? <div className="flex min-h-48 flex-col items-center justify-center px-6 py-10 text-center"><span className="flex size-12 items-center justify-center rounded-2xl bg-muted"><LockKeyhole className="size-5 text-muted-foreground" /></span><p className="mt-4 text-sm font-semibold">No readiness report loaded</p><p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">Run the report to compare source revisions, encrypted copies and browser review receipts.</p></div> : <div className="space-y-5 p-5 sm:p-6">
        <div className="rounded-2xl border bg-gradient-to-r from-violet-500/[0.06] to-primary/[0.04] p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Verified coverage</p><p className="mt-2 text-3xl font-bold tabular-nums">{data.coverage.matched.toLocaleString("en-IN")} <span className="text-lg font-medium text-muted-foreground">/ {data.coverage.total.toLocaleString("en-IN")}</span></p></div><Badge variant={percent === 100 ? "success" : "warning"}>{data.coverage.percent === null ? "No tracked rows" : `${data.coverage.percent}% matched`}</Badge></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-primary transition-[width]" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></div></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Gate label="Vault" ready={data.gates.vaultActive} detail={data.gates.vaultActive ? "Active and available" : "Vault activation required"} /><Gate label="Recovery" ready={data.gates.verifiedRecoveries >= 2} detail={`${data.gates.verifiedRecoveries}/2 verified copies`} /><Gate label="Principal devices" ready={data.gates.approvedDevices > 0} detail={`${data.gates.approvedDevices} authorized browser(s)`} /><Gate label="Account fallback" ready={data.gates.emailFallbackReady} detail={data.gates.emailFallbackReady ? "Compatible path verified" : "Account gaps remain"} /></div>
        <div className="overflow-hidden rounded-2xl border"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><tr>{["Module", "Total", "Missing", "Stale", "Unverified", "Failed", "Matched"].map((label) => <th className="px-3 py-3 first:px-4 last:px-4" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y">{data.rows.map((row) => <tr key={row.table} className="transition-colors hover:bg-muted/20"><td className="px-4 py-3 font-medium">{row.label}</td>{[row.total, row.missing, row.stale, row.unverified, row.failed, row.matched].map((value, index) => <td className="px-3 py-3 tabular-nums last:px-4" key={index}>{value}</td>)}</tr>)}</tbody></table></div></div>
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4"><div className="flex items-center gap-2"><LockKeyhole className="size-4 text-amber-600" /><p className="text-sm font-semibold text-amber-900 dark:text-amber-100">Cutover locked</p><Badge className="ml-auto" variant="warning">{data.blockers.length} blockers</Badge></div>{data.blockers.length ? <ul className="mt-3 grid gap-2 text-sm text-amber-900/75 dark:text-amber-100/70 sm:grid-cols-2">{data.blockers.map((blocker) => <li className="flex gap-2" key={blocker}><span aria-hidden>•</span><span>{blocker}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No report blockers, but cutover remains administratively disabled.</p>}</div>
        {canRecordReview ? <div className="rounded-2xl border p-4"><div className="flex items-start gap-3"><ClipboardCheck className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="font-semibold">Principal preflight review</p><p className="mt-1 text-sm leading-5 text-muted-foreground">Records an audit receipt only. It never authorizes deletion or changes the school privacy mode.</p></div></div><label className="mt-4 flex items-start gap-2 rounded-xl bg-muted/35 p-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={acknowledged} disabled={busy} onChange={(event) => setAcknowledged(event.target.checked)} /><span>I acknowledge that this is a review only, not permission to delete contact data or switch privacy modes.</span></label><div className="mt-3 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={busy || !acknowledged} onClick={() => void recordReview()}>Record Principal review</Button>{receipt ? <p className="break-all text-xs text-muted-foreground">Receipt: {receipt}</p> : null}</div></div> : null}
        <p className="text-xs leading-5 text-muted-foreground">A matching review is a browser assertion tied to stored revisions, not independent proof of decryptability. Shared login identities, backups, free text and provider retention are excluded. No plaintext is removed.</p>
      </div>}
    </CardContent>
  </Card>;
}
