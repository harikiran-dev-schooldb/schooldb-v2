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

  return (
    <Card className="overflow-hidden border-border/70 shadow-sm">
      <CardHeader className="border-b bg-muted/25 sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <Gauge className="size-4" />
            </span>
            <CardTitle className="text-base">Encryption coverage check</CardTitle>
          </div>
          <CardDescription className="max-w-3xl">
            Checks how many school contact records already have a matching encrypted copy. No phone numbers or secret keys are shown.
          </CardDescription>
        </div>
        <Button className="mt-3 shrink-0 sm:mt-0" variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}>
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {busy ? "Checking…" : data ? "Re-check coverage" : "Run coverage check"}
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        {!data ? (
          <div className="flex min-h-40 flex-col items-center justify-center px-6 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-muted">
              <LockKeyhole className="size-5 text-muted-foreground" />
            </span>
            <p className="mt-3 text-sm font-semibold">No check run yet</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              Click <strong>Run coverage check</strong> to see your school&apos;s encryption readiness checklist.
            </p>
          </div>
        ) : (
          <div className="space-y-5 p-5 sm:p-6">
            <div className="rounded-2xl border bg-secondary/35 p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Encrypted contact coverage</p>
                  <p className="mt-1.5 text-3xl font-bold tabular-nums">
                    {data.coverage.matched.toLocaleString("en-IN")}{" "}
                    <span className="text-lg font-medium text-muted-foreground">/ {data.coverage.total.toLocaleString("en-IN")}</span>
                  </p>
                </div>
                <Badge variant={percent === 100 ? "success" : "warning"}>
                  {data.coverage.percent === null ? "No tracked records" : `${data.coverage.percent}% protected`}
                </Badge>
              </div>
              <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Gate label="Vault" ready={data.gates.vaultActive} detail={data.gates.vaultActive ? "Active and ready" : "Set up Vault first"} />
              <Gate label="Backup codes" ready={data.gates.verifiedRecoveries >= 2} detail={`${data.gates.verifiedRecoveries} of 2 verified`} />
              <Gate label="Approved computers" ready={data.gates.approvedDevices > 0} detail={`${data.gates.approvedDevices} approved`} />
              <Gate label="Email login fallback" ready={data.gates.emailFallbackReady} detail={data.gates.emailFallbackReady ? "All staff ready" : "Some staff need email"} />
            </div>

            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
              <div className="flex items-center gap-2">
                <LockKeyhole className="size-4 text-amber-600" />
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">What&apos;s blocking full encryption?</p>
                <Badge className="ml-auto" variant="warning">
                  {data.blockers.length} {data.blockers.length === 1 ? "item" : "items"}
                </Badge>
              </div>
              {data.blockers.length ? (
                <ul className="mt-3 grid gap-2 text-sm text-amber-900/80 dark:text-amber-100/75 sm:grid-cols-2">
                  {data.blockers.map((blocker) => (
                    <li className="flex gap-2" key={blocker}>
                      <span aria-hidden>•</span>
                      <span>{blocker}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">No coverage blockers found. Final switch remains controlled by school rollout settings.</p>
              )}
            </div>

            <details className="rounded-2xl border bg-muted/10 p-3.5">
              <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
                View detailed module-by-module counts ({data.rows.length} modules)
              </summary>
              <div className="mt-3 overflow-hidden rounded-xl border bg-card">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        {["Module", "Total", "Missing", "Outdated", "Unchecked", "Failed", "Protected"].map((label) => (
                          <th className="px-3 py-2.5 first:px-4 last:px-4" key={label}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {data.rows.map((row) => (
                        <tr key={row.table} className="transition-colors hover:bg-muted/20">
                          <td className="px-4 py-2.5 font-medium">{row.label}</td>
                          {[row.total, row.missing, row.stale, row.unverified, row.failed, row.matched].map((value, index) => (
                            <td className="px-3 py-2.5 tabular-nums last:px-4" key={index}>{value}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>

            {canRecordReview ? (
              <div className="rounded-2xl border p-4">
                <div className="flex items-start gap-3">
                  <ClipboardCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold">Save Principal check-in receipt</p>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                      Saves an audit note that you reviewed this report. It never deletes contacts or changes privacy modes.
                    </p>
                  </div>
                </div>
                <label className="mt-3 flex items-start gap-2 rounded-xl bg-muted/35 p-3 text-xs">
                  <input className="mt-0.5 size-4 accent-primary" type="checkbox" checked={acknowledged} disabled={busy} onChange={(event) => setAcknowledged(event.target.checked)} />
                  <span>I understand this saves a review note only and does not delete any contact data.</span>
                </label>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button variant="outline" size="sm" disabled={busy || !acknowledged} onClick={() => void recordReview()}>
                    Save review receipt
                  </Button>
                  {receipt ? <p className="break-all text-xs text-muted-foreground">Receipt: {receipt}</p> : null}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
