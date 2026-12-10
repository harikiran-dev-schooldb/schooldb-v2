"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PRIVACY_ROLLOUT_STATES, type PrivacyReadiness, type PrivacyRolloutState } from "./privacy-rollout-core";

type Snapshot = {
  rollout: { state: PrivacyRolloutState; version: number; productionEnabled: boolean; lastReason: string | null; updatedAt: string };
  readiness: PrivacyReadiness;
  events: Array<{ id: string; fromState: PrivacyRolloutState; toState: PrivacyRolloutState; reason: string; createdAt: string }>;
  productionReleaseEnabled: boolean;
};

const labels: Record<PrivacyRolloutState, string> = {
  STANDARD_MODE: "Standard Mode", PRIVACY_PREPARATION: "Privacy Preparation", SYNTHETIC_TESTING: "Synthetic Testing",
  MIGRATION_VERIFICATION: "Migration Verification", RESTRICTED_PILOT: "Restricted Pilot", PRODUCTION_READINESS: "Production Readiness",
  APPROVED_PRIVACY_ACTIVATION: "Approved Privacy Activation", EMERGENCY_PROTECTION_HOLD: "Emergency Protection Hold",
};
const ordered = PRIVACY_ROLLOUT_STATES.slice(0, 7);

export function PrivacyRolloutPanel({ schoolSlug, initialSnapshot }: { schoolSlug: string; initialSnapshot: Snapshot }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const currentIndex = ordered.indexOf(snapshot.rollout.state);
  const next = currentIndex >= 0 ? ordered[currentIndex + 1] : snapshot.rollout.state === "EMERGENCY_PROTECTION_HOLD" ? "PRIVACY_PREPARATION" : undefined;
  async function transition(target: PrivacyRolloutState) {
    if (reason.trim().length < 10) { toast.error("Document a reason of at least 10 characters."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/v1/privacy-rollout", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ target, expectedVersion: snapshot.rollout.version, reason: reason.trim(), explicitActivation: target === "APPROVED_PRIVACY_ACTIVATION" }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Rollout transition failed.");
      setSnapshot(body.data); setReason(""); toast.success(`Moved to ${labels[target]}.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Rollout transition failed."); }
    finally { setBusy(false); }
  }
  return <Card className="border-border/70 shadow-sm">
    <CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><ShieldAlert className="size-5 text-primary"/>Production privacy rollout</CardTitle><CardDescription>School-specific, versioned activation gates. No transition changes another school.</CardDescription></div><Badge variant={snapshot.rollout.productionEnabled ? "success" : snapshot.rollout.state === "EMERGENCY_PROTECTION_HOLD" ? "destructive" : "warning"}>{labels[snapshot.rollout.state]}</Badge></div></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(snapshot.readiness).map(([key, ready]) => <div key={key} className="flex items-center gap-2 rounded-xl border p-3 text-xs">{ready ? <CheckCircle2 className="size-4 text-emerald-600"/> : <AlertTriangle className="size-4 text-amber-600"/>}<span>{key.replace(/([A-Z])/g," $1").toLowerCase()}</span></div>)}</div>
      {!snapshot.productionReleaseEnabled && <p className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 text-sm">Production activation is intentionally locked until the complete 7.3 exposure audit and role matrix pass. Preparation and verification states remain usable.</p>}
      <label className="grid gap-1.5 text-sm font-medium">Documented transition or rollback reason<textarea className="min-h-20 rounded-xl border bg-background p-3 text-sm" maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <div className="flex flex-wrap gap-2">{next && <Button disabled={busy || (next === "APPROVED_PRIVACY_ACTIVATION" && !snapshot.productionReleaseEnabled)} onClick={() => void transition(next)}>Advance to {labels[next]}</Button>}{snapshot.rollout.state !== "STANDARD_MODE" && snapshot.rollout.state !== "EMERGENCY_PROTECTION_HOLD" && <Button variant="destructive" disabled={busy} onClick={() => void transition("EMERGENCY_PROTECTION_HOLD")}>Place emergency protection hold</Button>}</div>
      <div><p className="text-sm font-semibold">Recent rollout evidence</p>{snapshot.events.length ? <ol className="mt-2 space-y-2">{snapshot.events.slice(0, 8).map(event => <li key={event.id} className="rounded-xl border p-3 text-xs"><p className="font-semibold">{labels[event.fromState]} → {labels[event.toState]}</p><p className="mt-1 text-muted-foreground">{event.reason}</p></li>)}</ol> : <p className="mt-2 text-xs text-muted-foreground">No rollout transitions recorded.</p>}</div>
    </CardContent>
  </Card>;
}
