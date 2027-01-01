"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MODULE_CONTACT_TYPES, moduleContactFields, moduleContactMatches, type ModuleContactType } from "./module-contact-core";
import { encryptModuleContact, decryptModuleContact } from "./module-contact-crypto";
import { unwrapVaultKeyForDevice } from "./vault-crypto";
import { loadDeviceKeyPair } from "./vault-device-store";

type RecordState = { id: string; keyVersion: number; updatedAt: string | null };
export function ModuleContactVault({ schoolId, schoolSlug }: { schoolId: string; schoolSlug: string }) {
  const [type, setType] = useState<ModuleContactType>("Teacher");
  const [sourceId, setSourceId] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [record, setRecord] = useState<RecordState | null>(null);
  const [payload, setPayload] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const session = useRef<{ key: CryptoKey; expires: number } | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requests = useRef<AbortController | null>(null);
  const lock = useCallback(() => {
    generation.current++;
    requests.current?.abort(); requests.current = null;
    session.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setRecord(null); setPayload({}); setBusy(false);
  }, []);
  useEffect(() => {
    const hide = () => { if (document.hidden) lock(); };
    document.addEventListener("visibilitychange", hide); window.addEventListener("pagehide", lock);
    return () => { lock(); document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", lock); };
  }, [lock]);

  async function run(action: "list" | "unlock" | "save", after = "") {
    if (busy) return;
    const current = generation.current;
    const controller = new AbortController(); requests.current = controller;
    setBusy(true); setMessage("");
    const valid = () => current === generation.current && !controller.signal.aborted && !document.hidden;
    function check() { if (!valid()) throw new DOMException("Session closed", "AbortError"); }
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${schoolSlug}`);
      if (!deviceId) throw new Error("Use an approved Principal browser. Login alone does not approve this device.");
      async function call(path: string, body?: unknown) {
        check();
        const response = await fetch(path, { cache: "no-store", signal: controller.signal,
          headers: { "x-school-slug": schoolSlug, "x-vault-device-id": deviceId!, ...(body ? { "Content-Type": "application/json" } : {}) },
          ...(body ? { method: "PUT", body: JSON.stringify(body) } : {}) });
        const result = await response.json(); check();
        if (!response.ok) throw new Error(result.message || "Encrypted contact operation unavailable.");
        return result.data;
      }
      const path = "/api/v1/vault/module-record";
      if (action === "list") {
        const page = await call(path + "?" + new URLSearchParams({ type, after }));
        if (page.schoolId !== schoolId || page.type !== type) throw new Error("School changed. Reload the workspace.");
        setIds(page.records.map((row: { id: string }) => row.id)); setCursor(page.nextCursor); return;
      }
      const selected = sourceId.trim();
      if (!selected) throw new Error("Choose or enter the school's record ID.");
      const query = path + "?" + new URLSearchParams({ type, sourceId: selected });
      function scope(row: RecordState) { return { schoolId, type, sourceId: selected, recordId: row.id, keyVersion: row.keyVersion }; }
      if (action === "unlock") {
        const device = await loadDeviceKeyPair(deviceId); check();
        if (!device) throw new Error("Device private key unavailable. Use the approved browser or supported recovery.");
        const unlocked = await call("/api/v1/vault/unlock");
        if (unlocked.schoolId !== schoolId) throw new Error("School changed. Reload the workspace.");
        const key = await unwrapVaultKeyForDevice(unlocked.wrappedKey, device.privateKey); check();
        const row = await call(query);
        if (row.schoolId !== schoolId || row.type !== type || row.sourceId !== selected || row.keyVersion !== unlocked.keyVersion) throw new Error("Record or Vault key changed. Reload.");
        const restored = row.ciphertext ? await decryptModuleContact(key, scope(row), row) : {};
        check();
        if (!restored || typeof restored !== "object" || Array.isArray(restored) || Object.entries(restored).some(([field, value]) => !moduleContactFields(type).includes(field) || typeof value !== "string")) throw new Error("Unexpected encrypted record format; no values were replaced.");
        setPayload(restored as Record<string, string>); setRecord(row);
        session.current = { key, expires: Date.now() + 5 * 60_000 };
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(lock, 5 * 60_000);
        setMessage("Unlocked in this browser for up to five minutes. Hiding the page locks it.");
      } else {
        const unlocked = session.current;
        if (!unlocked || !record || unlocked.expires <= Date.now()) { lock(); return; }
        const proposed = { ...payload };
        const encrypted = await encryptModuleContact(unlocked.key, scope(record), proposed); check();
        if (unlocked.expires <= Date.now()) { lock(); return; }
        if (!moduleContactMatches(proposed, await decryptModuleContact(unlocked.key, scope(record), encrypted))) throw new Error("Local verification failed; no save attempted.");
        check(); if (unlocked.expires <= Date.now()) { lock(); return; }
        await call(path, { type, sourceId: selected, id: record.id, keyVersion: record.keyVersion, expectedUpdatedAt: record.updatedAt, ...encrypted });
        const saved = await call(query);
        if (saved.schoolId !== schoolId || saved.sourceId !== selected || saved.type !== type || saved.id !== record.id || saved.keyVersion !== record.keyVersion || !moduleContactMatches(proposed, await decryptModuleContact(unlocked.key, scope(record), saved))) throw new Error("Stored verification failed. Lock and reload; retain the prior source for review.");
        check(); if (unlocked.expires <= Date.now()) { lock(); return; }
        setRecord(saved); setMessage("Encrypted contact saved and independently read back. Ordinary profile fields were not changed.");
      }
    } catch (error) { if (valid()) setMessage(error instanceof Error ? error.message : "Encrypted contact operation unavailable."); }
    finally { if (valid()) { requests.current = null; setBusy(false); } }
  }

  return <Card><CardHeader><CardTitle>Encrypted school contacts</CardTitle><CardDescription>Principal browser access for staff, admissions, transport, health contacts, pickup, visitors, support and WhatsApp archives.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">Only ciphertext leaves this browser on save. This workspace reads Vault records directly; it does not fill missing values from ordinary contact fields. Existing backfill conflicts must be reviewed before replacing either version.</p>
      <label className="block text-sm">Module<select className="mt-1 block w-full rounded-lg border bg-background p-2" value={type} disabled={busy} onChange={event => { lock(); setType(event.target.value as ModuleContactType); setSourceId(""); setIds([]); setCursor(null); }}>{MODULE_CONTACT_TYPES.map(value => <option key={value}>{value}</option>)}</select></label>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => void run("list")}>Load record IDs</Button>{cursor && <Button variant="outline" disabled={busy} onClick={() => void run("list", cursor)}>Next records</Button>}</div>
      {ids.length > 0 && <label className="block text-sm">Choose a record<select value={sourceId} disabled={busy} className="mt-1 block w-full rounded-lg border bg-background p-2" onChange={event => { lock(); setSourceId(event.target.value); }}><option value="">Select a record</option>{ids.map(id => <option key={id} value={id}>{id}</option>)}</select></label>}
      <label className="block text-sm">Record ID<Input className="mt-1" value={sourceId} disabled={busy} onChange={event => { lock(); setSourceId(event.target.value); }} /></label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy || !sourceId.trim()} onClick={() => void run("unlock")}>Unlock selected contact</Button><Button variant="outline" onClick={lock}>Lock and clear</Button></div>
      {record && <div className="grid gap-3 sm:grid-cols-2">{moduleContactFields(type).map(field => <div key={field}><label className="block text-sm">{field}{!Object.hasOwn(payload, field) ? " (not set)" : ""}<Input className="mt-1" autoComplete="off" disabled={busy} value={payload[field] ?? ""} onChange={event => setPayload(previous => ({ ...previous, [field]: event.target.value }))} /></label><button type="button" className="mt-1 text-xs underline" disabled={busy} onClick={() => setPayload(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== field)))}>Remove field</button></div>)}<Button disabled={busy} onClick={() => void run("save")}>Encrypt, save and verify</Button></div>}
      <p role="status" className="text-sm" aria-live="polite">{message}</p>
    </CardContent></Card>;
}
