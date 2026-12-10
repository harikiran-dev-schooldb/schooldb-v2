"use client";

import { useEffect, useState } from "react";
import { Archive, LoaderCircle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

type Policy = {
  studentRecordDays: number;
  supportTicketDays: number;
  notificationDays: number;
  operationalLogDays: number;
  securityAuditDays: number;
  legalHoldEnabled: boolean;
  automaticDeletionEnabled: boolean;
};
type Snapshot = {
  policy: Policy;
  candidates: Record<string, number>;
  enforcement: "REVIEW_ONLY";
  notice: string;
};

const fields: Array<{ key: keyof Pick<Policy, "studentRecordDays" | "supportTicketDays" | "notificationDays" | "operationalLogDays" | "securityAuditDays">; label: string; min: number }> = [
  { key: "studentRecordDays", label: "Student and academic records", min: 365 },
  { key: "supportTicketDays", label: "Closed support tickets", min: 90 },
  { key: "notificationDays", label: "Notification delivery reports", min: 30 },
  { key: "operationalLogDays", label: "Operational audit history", min: 30 },
  { key: "securityAuditDays", label: "Security audit history", min: 365 },
];

export function DataRetentionPanel({ schoolSlug }: { schoolSlug: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch("/api/v1/privacy/data-retention", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Could not load retention policy.");
        if (active) setSnapshot(payload.data);
      })
      .catch((error) => { if (active) toast.error(error instanceof Error ? error.message : "Could not load retention policy."); });
    return () => { active = false; };
  }, [schoolSlug]);

  async function save() {
    if (!snapshot) return;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/privacy/data-retention", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug },
        body: JSON.stringify({
          studentRecordDays: snapshot.policy.studentRecordDays,
          supportTicketDays: snapshot.policy.supportTicketDays,
          notificationDays: snapshot.policy.notificationDays,
          operationalLogDays: snapshot.policy.operationalLogDays,
          securityAuditDays: snapshot.policy.securityAuditDays,
          legalHoldEnabled: snapshot.policy.legalHoldEnabled,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not save retention policy.");
      setSnapshot((current) => current ? { ...current, policy: payload.data } : current);
      toast.success("Retention review policy saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save retention policy."); }
    finally { setBusy(false); }
  }

  if (!snapshot) return <Card><CardContent className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading retention controls…</CardContent></Card>;
  return <Card className="border-border/70 shadow-sm">
    <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><Archive className="size-5 text-primary" />Data retention controls</CardTitle><CardDescription>School-specific review periods and legal hold. Candidate counts never trigger deletion.</CardDescription></div><Badge variant="warning">Review only</Badge></div></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{fields.map((field) => <label key={field.key} className="rounded-xl border p-3 text-sm"><span className="font-medium">{field.label}</span><span className="mt-2 flex items-center gap-2"><Input type="number" min={field.min} max={36500} value={snapshot.policy[field.key]} onChange={(event) => setSnapshot((current) => current ? { ...current, policy: { ...current.policy, [field.key]: Number(event.target.value) } } : current)} /><span className="text-xs text-muted-foreground">days</span></span></label>)}</div>
      <div className="flex items-start justify-between gap-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-4"><div><p className="flex items-center gap-2 font-semibold"><ShieldAlert className="size-4" />Legal hold</p><p className="mt-1 text-sm text-muted-foreground">Preserve all candidate records while legal, regulatory or incident review is active.</p></div><Switch checked={snapshot.policy.legalHoldEnabled} onCheckedChange={(value) => setSnapshot((current) => current ? { ...current, policy: { ...current.policy, legalHoldEnabled: value } } : current)} aria-label="Legal hold" /></div>
      <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">{Object.entries(snapshot.candidates).map(([key, count]) => <div className="rounded-xl border bg-muted/20 p-3" key={key}><p className="text-2xl font-bold tabular-nums">{count}</p><p className="text-xs text-muted-foreground">{key.replaceAll(/([A-Z])/g, " $1").toLowerCase()}</p></div>)}</div>
      <p className="text-xs leading-5 text-muted-foreground">{snapshot.notice} Automatic deletion is database-locked off; security and Vault evidence remains preserved.</p>
      <Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save retention policy"}</Button>
    </CardContent>
  </Card>;
}
