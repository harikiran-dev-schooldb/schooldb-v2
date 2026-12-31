"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { runContactBackfill } from "./contact-backfill-client";
import { loadDeviceKeyPair } from "./vault-device-store";
import { unwrapVaultKeyForDevice } from "./vault-crypto";
import type { MigrationModule } from "./migration-readiness-core";

export function ContactBackfillPanel({ schoolSlug }: { schoolSlug: string }) {
  const running = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<MigrationModule[] | null>(null);
  useEffect(() => {
    const stop = () => running.current?.abort();
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => { stop(); document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", stop); };
  }, [schoolSlug]);

  async function start(copy: boolean) {
    if (running.current) return;
    const controller = new AbortController();
    running.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 5 * 60 * 1000);
    setBusy(true);
    setMessage(copy ? "Unlocking approved browser…" : "Checking current coverage…");
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${schoolSlug}`);
      if (!deviceId) throw new Error("Use an approved Principal browser before migrating.");
      async function call(path: string, body?: unknown) {
        controller.signal.throwIfAborted();
        const response = await fetch(path, { cache: "no-store", signal: controller.signal,
          headers: { "x-school-slug": schoolSlug, "x-vault-device-id": deviceId!, ...(body ? { "Content-Type": "application/json" } : {}) },
          ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
        const result = await response.json();
        controller.signal.throwIfAborted();
        if (!response.ok) throw new Error(result.message || "Migration paused. Originals retained.");
        return result.data;
      }
      let conflicts = 0;
      if (copy) {
        const keys = await loadDeviceKeyPair(deviceId);
        if (!keys) throw new Error("This browser has no approved device private key.");
        const unlocked = await call("/api/v1/vault/unlock");
        const key = await unwrapVaultKeyForDevice(unlocked.wrappedKey, keys.privateKey);
        const path = "/api/v1/vault/contact-backfill";
        const result = await runContactBackfill({ key, schoolId: unlocked.schoolId, keyVersion: unlocked.keyVersion, signal: controller.signal,
          transport: { page: (type, after, sourceId) => call(path + "?" + new URLSearchParams({ type, after, ...(sourceId ? { sourceId } : {}) })), write: value => call(path, value) },
          onProgress: progress => setMessage(`${progress.type}: ${progress.checked} checked · ${progress.copied} new copies · ${progress.conflicts} conflicts. Originals retained.`) });
        conflicts = result.conflicts;
      }
      const report = await call("/api/v1/privacy-policy/migration-readiness");
      setRows(report.rows);
      const unresolved = report.coverage.missing + report.coverage.stale + report.coverage.unverified + report.coverage.failed;
      setMessage(`${copy ? "Pass finished" : "Coverage checked"}. ${unresolved} unresolved records in the current scan; ${conflicts} conflicts in this pass. ${unresolved || conflicts ? "Resolve differences and resume before cutover." : "Tracked copies reconcile at this scan; refresh before any cutover."} Originals retained. Privacy mode unchanged.`);
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Migration paused. Originals retained.");
      else setMessage("Migration paused and browser key released. Resume safely from current database state.");
    } finally { window.clearTimeout(timeout); if (running.current === controller) { running.current = null; setBusy(false); } }
  }
  return <Card><CardHeader><CardTitle>Encrypt existing school contacts</CardTitle><CardDescription>Resumable copy and readback verification across students and nine school contact modules.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">This step encrypts existing contacts into Vault copies. It preserves originals and never replaces an existing Vault edit. Differences require review. Shared login identities, communication settings, free text, JSON documents, external services and historical backups are outside this backfill.</p>
      <p className="text-sm text-muted-foreground">Deploy compatible web and Android clients before starting: migrated student contacts use the encrypted reveal workflow and require an available approved Principal browser for delivery.</p>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={acknowledged} disabled={busy} onChange={event => setAcknowledged(event.target.checked)} />I have verified recovery arrangements. I understand originals remain until a separately verified cutover.</label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy || !acknowledged} onClick={() => void start(true)}>Start / resume encryption and verification</Button><Button variant="outline" disabled={busy} onClick={() => void start(false)}>Refresh coverage</Button>{busy && <Button variant="outline" onClick={() => running.current?.abort()}>Pause and lock</Button>}</div>
      <p role="status" aria-live="polite" className="text-sm">{message}</p>
      {rows && <div className="overflow-auto"><table className="w-full text-sm"><caption className="sr-only">Current school contact migration coverage</caption><thead><tr><th className="text-left">Module</th><th>Total</th><th>Matching</th><th>Unresolved</th></tr></thead><tbody>{rows.map(row => <tr key={row.table}><td>{row.label}</td><td className="text-center">{row.total}</td><td className="text-center">{row.matched}</td><td className="text-center">{row.missing + row.stale + row.unverified + row.failed}</td></tr>)}</tbody></table></div>}
      <p className="text-xs text-muted-foreground">Closing or hiding this page pauses migration. Resume performs a fresh scan and rechecks stored ciphertext. A verified copy is evidence of matching values at that revision, not proof that plaintext has been removed everywhere.</p>
    </CardContent></Card>;
}
