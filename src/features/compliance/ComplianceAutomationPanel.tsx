"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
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
  return (
    <section className="space-y-3 rounded-2xl border bg-card px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Sparkles className="size-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-foreground">Compliance action digest</h2>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                Automation
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Opt in to admin-only inbox reminders and monthly readiness snapshots; no automated family messages are sent.
            </p>
          </div>
        </div>
        {!data ? (
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={load}>
            {busy ? "Loading…" : "Load compliance digest"}
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" type="button" disabled={busy} onClick={load}>Refresh</Button>
            <Button type="button" size="sm" disabled={busy} onClick={toggle}>{data.enabled ? "Disable" : "Enable"} digests</Button>
          </div>
        )}
      </div>

      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {message && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{message}</p>}

      {data && (
        <div className="space-y-3 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Scheduled digests: {data.enabled ? "Enabled" : "Disabled"}
            </span>
            <span>
              Last successful scan: {format(data.lastSuccessAt)} · Last attempt: {format(data.lastAttemptAt)}
            </span>
          </div>
          {s && data.report ? (
            <>
              <p className="text-xs font-medium text-muted-foreground">
                {data.report.academicYear.name} · {data.report.day} IST · {s.students} active students
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Overdue deadlines", s.overdueDeadlines],
                  ["Due within 7 days", s.upcomingDeadlines],
                  ["Consent not recorded", s.consentMissing],
                  ["Consent pending", s.consentPending],
                  ["Consent received", s.consentReceived],
                  ["Consent declined", s.consentDeclined],
                  ["Consent not required", s.consentNotRequired],
                  ["APAAR not recorded", s.apaarMissing],
                  ["PEN not recorded", s.penMissing],
                  ["Unresolved attendance cases", s.openCases],
                  ["Cases without notice", s.noNotice],
                  ["Latest delivery failed", s.failedNotices],
                  ["Follow-up review due", s.followUpsDue],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border bg-muted/20 p-3">
                    <p className="text-[11px] text-muted-foreground">{label}</p>
                    <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Activate an academic year to see the digest.</p>
          )}
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Daily alerts cover deadlines and unresolved attendance notice issues. Monday reminders also cover missing identity fields and unrecorded or pending consent. The first successful scan each month publishes a snapshot. Missing identity data alone does not establish legal non-compliance.
          </p>
        </div>
      )}
    </section>
  );
}
