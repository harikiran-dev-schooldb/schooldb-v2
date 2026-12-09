"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { loadComplianceAutomation, setComplianceAutomation } from "./automation-actions";

type Data = Awaited<ReturnType<typeof loadComplianceAutomation>>;
export function ComplianceAutomationPanel({ schoolSlug }: { schoolSlug: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function load() {
    setBusy(true); setError(""); setMessage("");
    try { setData(await loadComplianceAutomation(schoolSlug)); }
    catch { setError("Unable to load the compliance summary. Check access and try again."); }
    finally { setBusy(false); }
  }
  async function toggle() {
    if (!data || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await setComplianceAutomation(schoolSlug, !data.enabled);
      setData(old => old ? { ...old, enabled: result.enabled } : old);
      setMessage(result.enabled ? "Administrator digests enabled." : "Future digests disabled.");
    } catch { setError("Unable to confirm the setting change. Reload before retrying."); }
    finally { setBusy(false); }
  }
  const format = (value: string | null) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "Not yet run";
  const s = data?.report?.summary;
  return <section className="space-y-4 rounded-2xl border bg-card p-5">
    <header><p className="text-xs font-bold uppercase tracking-widest text-primary">SchoolDB · Compliance automation</p><h2 className="mt-1 text-xl font-bold">Compliance action digest</h2><p className="mt-2 text-sm text-muted-foreground">Review active-year identity readiness, deadlines and outstanding attendance notices. Opt in to administrator-only inbox reminders and a monthly summary; no automated family messages are sent.</p></header>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {!data ? <Button type="button" disabled={busy} onClick={load}>{busy ? "Loading…" : "Load compliance digest"}</Button> : <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><p className="font-semibold">Scheduled digests: {data.enabled ? "Enabled" : "Disabled"}</p><p className="mt-1 text-xs text-muted-foreground">Last successful scan: {format(data.lastSuccessAt)} · Last attempt: {format(data.lastAttemptAt)}</p></div><div className="flex gap-2"><Button variant="outline" type="button" disabled={busy} onClick={load}>Refresh</Button><Button type="button" disabled={busy} onClick={toggle}>{data.enabled ? "Disable" : "Enable"} digests</Button></div></div>
      {s && data.report ? <><p className="text-sm font-medium">{data.report.academicYear.name} · {data.report.day} IST · {s.students} active students</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Overdue deadlines",s.overdueDeadlines],["Due within 7 days",s.upcomingDeadlines],["Consent not recorded",s.consentMissing],["Consent pending",s.consentPending],["Consent received",s.consentReceived],["Consent declined",s.consentDeclined],["Consent not required",s.consentNotRequired],["APAAR not recorded",s.apaarMissing],["PEN not recorded",s.penMissing],["Unresolved attendance cases",s.openCases],["Cases without notice",s.noNotice],["Latest delivery failed",s.failedNotices],["Follow-up review due",s.followUpsDue]].map(([label,value]) => <div key={label} className="rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div>)}
      </div></> : <p className="text-sm text-muted-foreground">Activate an academic year to see the digest.</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">Daily alerts cover deadlines and unresolved attendance notice issues. Monday reminders also cover missing identity fields and unrecorded or pending consent. The first successful scan each month publishes a snapshot. A missed or queued notice requires human review, not an automatic resend. Declined or not-required consent is tracked separately. Missing identity data alone does not establish legal non-compliance. Disabling affects future digests, not previously published messages.</p>
    </>}
  </section>;
}
