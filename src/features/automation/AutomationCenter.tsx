"use client";

import Link from "next/link";
import { Activity, AlertTriangle, BellRing, CheckCircle2, Clock3, MessageSquareText, Play, Plus, RefreshCw, ShieldCheck, Trash2, Workflow } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

type Rule = { id: string; name: string; trigger: string; enabled: boolean; requiresApproval: boolean; channels: string[]; scheduleHour: number; minimumOverdueDays:number; minimumCandidates:number; quietHoursStart: number; quietHoursEnd: number; maxRetries: number; templateTitle: string; templateBody: string; lastEvaluatedAt: string | null };
type Run = { id: string; status: string; candidateCount: number; deliveredCount: number; skippedCount: number; failedCount: number; startedAt: string; rule: { name: string } };

const triggerDefaults: Record<string, { name: string; title: string; body: string }> = {
  ATTENDANCE_ABSENT: { name: "Daily absence alert", title: "Attendance update for {{student}}", body: "{{student}} was marked absent today. Contact the school if this needs correction." },
  FEE_OVERDUE: { name: "Overdue fee reminder", title: "Fee reminder for {{student}}", body: "A fee installment for {{student}} is overdue. Please review the fee ledger for details." },
  ADMISSION_INCOMPLETE: { name: "Admission follow-up", title: "Admission follow-up: {{student}}", body: "The admission record for {{student}} still needs attention." },
  LEAVE_REQUEST_PENDING: { name: "Pending leave alert", title: "Leave request pending for {{student}}", body: "A leave request for {{student}} is waiting for review." },
  EXAM_RESULTS_PUBLISHED: { name: "Published results alert", title: "Results published", body: "New exam results are available in SchoolDB." },
};

export function AutomationCenter({ schoolSlug, canOpenCommunications = true, initialRules, initialRuns, initialPendingApproval, initialPaused, initialPendingByRule }: { schoolSlug: string; canOpenCommunications?: boolean; initialRules: Rule[]; initialRuns: Run[]; initialPendingApproval: number; initialPaused:boolean; initialPendingByRule:Record<string,number> }) {
  const [rules, setRules] = useState(initialRules);
  const [runs, setRuns] = useState(initialRuns);
  const [pendingApproval, setPendingApproval] = useState(initialPendingApproval);
  const [paused,setPaused] = useState(initialPaused);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone: "primary" | "warning" | "destructive";
    action: () => Promise<void>;
  } | null>(null);
  const [pendingByRule,setPendingByRule] = useState(initialPendingByRule);
  const [preview,setPreview] = useState<{id:string;candidates:number;meetsCondition:boolean;minimumCandidates:number;note:string}|null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [trigger, setTrigger] = useState("ATTENDANCE_ABSENT");
  const [channels, setChannels] = useState(["IN_APP", "PUSH"]);

  async function refresh() {
    const response = await fetch("/api/v1/automation-rules", { cache: "no-store" });
    const payload = await response.json();
    if (response.ok && payload.success) { setRules(payload.data.rules); setRuns(payload.data.runs); setPendingApproval(payload.data.pendingApproval); setPaused(payload.data.paused); setPendingByRule(payload.data.pendingByRule ?? {}); }
  }

  async function createRule(form: FormData) {
    setBusy("create");
    const defaults = triggerDefaults[trigger];
    try {
      const response = await fetch("/api/v1/automation-rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: String(form.get("name") || defaults.name), trigger, enabled: false, requiresApproval: true, channels, scheduleHour: Number(form.get("scheduleHour")??8), minimumOverdueDays:Number(form.get("minimumOverdueDays")??1),minimumCandidates:Number(form.get("minimumCandidates")??1), quietHoursStart: Number(form.get("quietHoursStart")), quietHoursEnd: Number(form.get("quietHoursEnd")), maxRetries: Number(form.get("maxRetries")), templateTitle: String(form.get("templateTitle") || defaults.title), templateBody: String(form.get("templateBody") || defaults.body) }) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Could not create rule.");
      toast.success("Disabled rule created. Preview before enabling.");
      await refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create rule."); }
    finally { setBusy(null); }
  }

  async function patchRule(rule: Rule, change: Partial<Rule>) {
    setBusy(rule.id);
    try {
      const response = await fetch(`/api/v1/automation-rules/${rule.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      if (!response.ok) throw new Error("Could not update the rule.");
      await refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update the rule."); }
    finally { setBusy(null); }
  }

  function runRule(id: string) {
    setConfirmState({
      title: "Queue rule evaluation?",
      description: "Evaluate this enabled rule and queue eligible actions for review. No messages are sent directly.",
      confirmLabel: "Queue evaluation",
      tone: "primary",
      action: async () => {
        setBusy(id);
        try { const response = await fetch(`/api/v1/automation-rules/${id}/run`, { method: "POST" }); const payload = await response.json(); if (!response.ok) throw new Error(payload.message || "Run failed."); toast.success("Automation evaluated."); await refresh(); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Run failed."); } finally { setBusy(null); }
      },
    });
  }

  function deleteRule(id: string) {
    setConfirmState({
      title: "Delete automation rule?",
      description: "This removes the unused rule permanently. Rules with execution history must be disabled instead.",
      confirmLabel: "Delete rule",
      tone: "destructive",
      action: async () => {
        setBusy(id); try { const response = await fetch(`/api/v1/automation-rules/${id}`, { method: "DELETE" }); if (!response.ok) throw new Error("Could not delete rule."); await refresh(); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete rule."); } finally { setBusy(null); }
      },
    });
  }

  function approvePending(rule:Rule) {
    const expectedCount=pendingByRule[rule.id] ?? 0;
    if(!expectedCount) return;
    setConfirmState({
      title: `Approve ${expectedCount} pending action(s)?`,
      description: `Release queued actions for “${rule.name}” for scheduled delivery after reviewing the rule and audience.`,
      confirmLabel: `Approve ${expectedCount}`,
      tone: "warning",
      action: async () => {
        setBusy("approve");
        try {
          const response=await fetch("/api/v1/automation-actions/approve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ruleId:rule.id,expectedCount})});
          const payload=await response.json();
          if(!response.ok||!payload.success) throw new Error(payload.message||"Approval failed.");
          toast.success("Actions approved for scheduled delivery."); await refresh();
        } catch(error){toast.error(error instanceof Error?error.message:"Approval failed.");} finally{setBusy(null);}
      },
    });
  }
  async function previewRule(id:string) {
    setBusy(id); setPreview(null);
    try {
      const response=await fetch(`/api/v1/automation-rules/${id}/preview`,{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok||!payload.success) throw new Error(payload.message||"Preview unavailable.");
      setPreview({id,candidates:payload.data.candidates,meetsCondition:payload.data.meetsCondition,minimumCandidates:payload.data.minimumCandidates,note:payload.data.note});
    } catch(error){toast.error(error instanceof Error?error.message:"Preview unavailable.");} finally{setBusy(null);}
  }
  function changePause(next:boolean) {
    setConfirmState({
      title: next ? "Pause school automation?" : "Resume school automation?",
      description: next
        ? "Pause new evaluations and queued automation delivery for this school. Already dispatched messages cannot be recalled."
        : "Resume eligible automation rules and queued deliveries for this school.",
      confirmLabel: next ? "Pause automation" : "Resume automation",
      tone: next ? "warning" : "primary",
      action: async () => {
        setBusy("pause");
        try {
          const response=await fetch("/api/v1/automation-rules/pause",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({paused:next})});
          const payload=await response.json();
          if(!response.ok||!payload.success) throw new Error(payload.message||"Pause update failed.");
          await refresh(); toast.success(next?"Automation paused.":"Automation resumed.");
        } catch(error){toast.error(error instanceof Error?error.message:"Pause update failed.");} finally{setBusy(null);}
      },
    });
  }

  const defaults = triggerDefaults[trigger];
  const enabledCount = rules.filter((rule) => rule.enabled).length;
  const failedRuns = runs.reduce((sum, run) => sum + run.failedCount, 0);
  const healthChecks = [
    {
      label: "Automation engine",
      ok: !paused,
      detail: paused ? "Paused (no new claims)" : "Active & ready",
    },
    {
      label: "Enabled rules",
      ok: enabledCount > 0,
      detail: enabledCount > 0 ? `${enabledCount} of ${rules.length} enabled` : "Enable at least 1 rule",
    },
    {
      label: "Pending approvals",
      ok: pendingApproval === 0,
      detail: pendingApproval === 0 ? "Queue is clear" : `${pendingApproval} waiting for review`,
    },
    {
      label: "Recent failures",
      ok: failedRuns === 0,
      detail: failedRuns === 0 ? "0 failed deliveries" : `${failedRuns} retryable error(s)`,
    },
  ];
  const allHealthy = healthChecks.every((check) => check.ok);

  return <PageContainer><PageHeader title="Automation & Alerts" description="Connect attendance, fees, admissions, leave and results to reliable, preference-aware communication." />
    <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric icon={Workflow} label="Rules" value={String(rules.length)} detail={`${enabledCount} enabled`} /><Metric icon={ShieldCheck} label="Awaiting approval" value={String(pendingApproval)} detail="Human-reviewed actions" warning={pendingApproval > 0} /><Metric icon={CheckCircle2} label="Delivered" value={String(runs.reduce((sum, run) => sum + run.deliveredCount, 0))} detail="Across recent runs" /><Metric icon={Activity} label="Failures" value={String(failedRuns)} detail="Retryable delivery errors" warning={failedRuns > 0} /></section>
    <Card className="mb-5 rounded-2xl border-border/75">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className={`grid size-9 place-items-center rounded-xl ${allHealthy ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/12 text-amber-600 dark:text-amber-400"}`}>
              {allHealthy ? <CheckCircle2 className="size-4.5" /> : <AlertTriangle className="size-4.5" />}
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Automations Health Check</p>
              <p className="text-xs text-muted-foreground">
                {allHealthy ? "All automation checks look healthy." : "Review highlighted items below before enabling daily runs."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canOpenCommunications && (
              <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-xs">
                <Link href={`/${schoolSlug}/communications`}>
                  <MessageSquareText className="size-3.5" /> Starter Templates
                </Link>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              disabled={busy !== null}
              onClick={async () => {
                setBusy("health");
                try {
                  await refresh();
                  toast.success("Health check refreshed.");
                } catch {
                  toast.error("Could not refresh health status.");
                } finally {
                  setBusy(null);
                }
              }}
            >
              <RefreshCw className={`size-3.5 ${busy === "health" ? "animate-spin" : ""}`} /> Check now
            </Button>
          </div>
        </div>
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {healthChecks.map((check) => (
            <div
              key={check.label}
              className={`rounded-xl border px-3 py-2.5 ${check.ok ? "border-emerald-500/25 bg-emerald-500/[0.04]" : "border-amber-500/35 bg-amber-500/[0.06]"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{check.label}</span>
                <span className={`size-2 rounded-full ${check.ok ? "bg-emerald-500" : "bg-amber-500"}`} />
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{check.detail}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-xs"><div><p className="font-semibold text-foreground">{paused?"School automation paused":"School automation active"}</p><p className="text-xs text-muted-foreground">Pause blocks new claims; already dispatched messages cannot be recalled. New rules are disabled and require approval.</p></div><Button variant="outline" disabled={busy!==null} onClick={()=>void changePause(!paused)}>{paused?"Resume automation":"Emergency pause"}</Button></div>
    {pendingApproval > 0 ? <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100"><div><p className="font-semibold">{pendingApproval} action(s) require approval</p><p className="text-sm">Review rule context below, then release the queued messages.</p></div><p className="text-sm font-medium">Review and approve each rule below.</p></div> : null}
    <div className="grid items-start gap-5 xl:grid-cols-[0.9fr_1.1fr]"><Card><CardHeader><CardTitle className="flex items-center gap-2"><Plus className="size-5 text-primary" /> New automation</CardTitle><CardDescription>Daily worker around 08:15 IST. New rules start disabled and require approval. Preview is read-only.</CardDescription></CardHeader><CardContent><form action={(form) => void createRule(form)} className="space-y-4"><label className="grid gap-1.5 text-sm font-medium">Trigger<select value={trigger} onChange={(event) => setTrigger(event.target.value)} className="h-11 rounded-xl border border-input bg-card px-3 text-sm text-foreground shadow-[0_1px_2px_rgb(11_18_32/0.05)] outline-none transition hover:border-primary/45 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15">{Object.keys(triggerDefaults).map((value) => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">Rule name<input name="name" defaultValue={defaults.name} key={`${trigger}:name`} className="h-11 rounded-xl border border-input bg-card px-3 text-sm shadow-[0_1px_2px_rgb(11_18_32/0.05)]" /></label><div className="grid grid-cols-2 gap-3"><NumberField name="scheduleHour" label="Earliest IST hour (daily worker at 08:15)" value={8} min={0} max={8} /><NumberField name="minimumCandidates" label="Minimum candidate rows" value={1} min={1} max={1000} />{trigger==="FEE_OVERDUE"&&<NumberField name="minimumOverdueDays" label="Minimum overdue days" value={1} min={1} max={365} />}<NumberField name="maxRetries" label="Max retries" value={3} min={1} max={5} /><NumberField name="quietHoursStart" label="Quiet hours start" value={20} min={0} max={23} /><NumberField name="quietHoursEnd" label="Quiet hours end" value={7} min={0} max={23} /></div><fieldset><legend className="text-sm font-medium">Channels</legend><div className="mt-2 flex flex-wrap gap-2">{["IN_APP", "PUSH", "EMAIL", "WHATSAPP"].map((channel) => <button key={channel} type="button" onClick={() => setChannels((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel])} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${channels.includes(channel) ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border bg-card text-foreground hover:border-primary/40"}`}>{channel.replace("_", " ")}</button>)}</div></fieldset><label className="grid gap-1.5 text-sm font-medium">Title<input name="templateTitle" key={`${trigger}:title`} defaultValue={defaults.title} className="h-11 rounded-xl border border-input bg-card px-3 text-sm shadow-[0_1px_2px_rgb(11_18_32/0.05)]" /></label><label className="grid gap-1.5 text-sm font-medium">Message<textarea name="templateBody" key={`${trigger}:body`} defaultValue={defaults.body} rows={4} className="rounded-xl border border-input bg-card p-3 text-sm shadow-[0_1px_2px_rgb(11_18_32/0.05)]" /></label><label className="flex items-start gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" name="requiresApproval" className="mt-1" checked disabled readOnly /><span><strong>Require administrator approval</strong><span className="mt-0.5 block text-xs text-muted-foreground">Actions pause before delivery until released.</span></span></label><Button disabled={busy !== null || channels.length === 0}>{busy === "create" ? "Creating…" : "Create rule"}</Button></form></CardContent></Card>
      <div className="space-y-4"><Card><CardHeader><CardTitle>Active rules</CardTitle><CardDescription>WhatsApp delivery requires the matching approved template and automation setting.</CardDescription></CardHeader><CardContent className="space-y-3">{rules.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No automation rules yet.</p> : rules.map((rule) => <div key={rule.id} className="rounded-2xl border p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{rule.name}</p><Badge variant={rule.requiresApproval ? "warning" : "secondary"}>{rule.requiresApproval ? "Approval" : "Automatic"}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{rule.trigger.replaceAll("_", " ")} · {rule.channels.join(" · ")} · Earliest hour {rule.scheduleHour}:00 IST · Minimum {rule.minimumCandidates} rows{rule.trigger==="FEE_OVERDUE"?` · ${rule.minimumOverdueDays} overdue days`:""}</p></div><Switch checked={rule.enabled} disabled={busy !== null} onCheckedChange={(enabled) => void patchRule(rule, { enabled })} aria-label={`Enable ${rule.name}`} /></div><p className="mt-3 text-sm text-muted-foreground">{rule.templateBody}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy !== null || !rule.enabled || paused} onClick={() => void runRule(rule.id)}><Play className="size-4" /> Queue evaluation</Button><Button size="sm" variant="outline" disabled={busy!==null} onClick={()=>void previewRule(rule.id)}>Dry run</Button>{(pendingByRule[rule.id]??0)>0&&<Button size="sm" disabled={busy!==null||paused||!rule.enabled} onClick={()=>void approvePending(rule)}>Approve {pendingByRule[rule.id]}</Button>}<Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => void deleteRule(rule.id)}><Trash2 className="size-4 text-destructive" /> Delete</Button></div>{preview?.id===rule.id&&<div className="mt-3 rounded-lg border p-3 text-sm"><p className="font-semibold">{preview.candidates} candidate rows · {preview.meetsCondition?"Condition met":"Condition not met"} (minimum {preview.minimumCandidates})</p><p className="text-xs text-muted-foreground">{preview.note}</p></div>}</div>)}</CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Clock3 className="size-5 text-primary" /> Recent runs</CardTitle></CardHeader><CardContent className="space-y-2">{runs.slice(0, 12).map((run) => <div key={run.id} className="flex items-center justify-between gap-3 rounded-xl border p-3"><div><p className="text-sm font-semibold">{run.rule.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{new Date(run.startedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {run.candidateCount} candidate(s)</p></div><div className="text-right"><Badge variant={run.status === "COMPLETED" ? "success" : run.status === "PARTIAL" || run.status === "RUNNING" ? "warning" : "destructive"}>{run.status}</Badge><p className="mt-1 text-xs text-muted-foreground">{run.deliveredCount} sent · {run.failedCount} failed</p></div></div>)}</CardContent></Card></div></div>
    <ConfirmDialog
      open={Boolean(confirmState)}
      onOpenChange={(open) => { if (!open) setConfirmState(null); }}
      title={confirmState?.title ?? "Please confirm"}
      description={confirmState?.description ?? ""}
      confirmLabel={confirmState?.confirmLabel ?? "Continue"}
      tone={confirmState?.tone ?? "primary"}
      pending={busy !== null}
      onConfirm={() => {
        const pending = confirmState;
        setConfirmState(null);
        if (pending) void pending.action();
      }}
    />
  </PageContainer>;
}

function Metric({ icon: Icon, label, value, detail, warning = false }: { icon: typeof BellRing; label: string; value: string; detail: string; warning?: boolean }) { return <Card className={warning ? "border-amber-300 bg-amber-50/50 dark:border-amber-500/35 dark:bg-amber-500/10" : ""}><CardContent className="p-4"><div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p><Icon className="size-4 text-primary" /></div><p className="mt-2 text-2xl font-bold">{value}</p><p className="text-xs text-muted-foreground">{detail}</p></CardContent></Card>; }
function NumberField({ name, label, value, min, max }: { name: string; label: string; value: number; min: number; max: number }) { return <label className="grid gap-1.5 text-xs font-medium">{label}<input type="number" name={name} defaultValue={value} min={min} max={max} className="h-10 rounded-xl border px-3" /></label>; }
