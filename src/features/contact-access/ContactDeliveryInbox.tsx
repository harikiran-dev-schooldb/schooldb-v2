"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, LockKeyhole, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchool } from "@/contexts/school-context";
import { decryptContactPayload, unwrapVaultKeyForDevice } from "@/features/privacy/vault-crypto";
import { loadDeviceKeyPair } from "@/features/privacy/vault-device-store";
import { contactDeliveryExpiry, encryptContactDelivery, type ContactDeliveryBinding } from "./delivery-crypto";

type PendingDelivery = {
  requestId: string;
  requesterName: string;
  requesterRole: string;
  studentName: string;
  reason: string;
  publicKeyJwk: JsonWebKey;
  binding: ContactDeliveryBinding;
  encrypted: { id: string; ciphertext: string; nonce: string; keyVersion: number };
};

export function ContactDeliveryInbox() {
  const { school, membership } = useSchool();
  return <ScopedContactDeliveryInbox key={`${school.id}:${membership.id}`} />;
}

function ScopedContactDeliveryInbox() {
  const { school } = useSchool();
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [items, setItems] = useState<PendingDelivery[]>([]);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const lockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lock = useCallback(() => {
    generation.current += 1;
    if (lockTimer.current) clearTimeout(lockTimer.current);
    lockTimer.current = null;
    setVaultKey(null); setItems([]); setBusy(false);
  }, []);
  useEffect(() => {
    const hide = () => { if (document.visibilityState !== "visible") lock(); };
    window.addEventListener("pagehide", lock); document.addEventListener("visibilitychange", hide);
    return () => { generation.current += 1; if (lockTimer.current) clearTimeout(lockTimer.current); window.removeEventListener("pagehide", lock); document.removeEventListener("visibilitychange", hide); };
  }, [lock]);
  async function pending(deviceId: string) {
    const response = await fetch("/api/v1/contact-delivery", { cache: "no-store", headers: { "x-school-slug": school.slug, "x-vault-device-id": deviceId } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || "Could not load delivery requests.");
    return body.data as PendingDelivery[];
  }
  async function unlock() {
    const current = ++generation.current; setBusy(true);
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${school.slug}`);
      if (!deviceId) throw new Error("Register this Principal browser as a Vault device first.");
      const keys = await loadDeviceKeyPair(deviceId);
      if (!keys) throw new Error("This browser's Vault private key is unavailable.");
      const response = await fetch("/api/v1/vault/unlock", { cache: "no-store", headers: { "x-school-slug": school.slug, "x-vault-device-id": deviceId } });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Vault unlock failed.");
      if (body.data.schoolId !== school.id) throw new Error("Vault school changed. Unlock again.");
      const key = await unwrapVaultKeyForDevice(body.data.wrappedKey, keys.privateKey);
      const requests = await pending(deviceId);
      if (current !== generation.current || document.hidden) return;
      setVaultKey(key); setItems(requests);
      lockTimer.current = setTimeout(lock, 5 * 60_000);
    } catch (error) { if (current === generation.current && !document.hidden) toast.error(error instanceof Error ? error.message : "Vault unlock failed."); }
    finally { if (current === generation.current) setBusy(false); }
  }
  async function refresh() {
    const deviceId = localStorage.getItem(`schooldb-vault-device:${school.slug}`);
    if (!deviceId || !vaultKey || busy || document.hidden) return;
    const current = generation.current;
    setBusy(true);
    try {
      const requests = await pending(deviceId);
      if (current === generation.current && !document.hidden) setItems(requests);
    } catch (error) { if (current === generation.current && !document.hidden) toast.error(error instanceof Error ? error.message : "Could not refresh requests."); }
    finally { if (current === generation.current) setBusy(false); }
  }
  async function deliver(item: PendingDelivery) {
    if (!vaultKey || busy || document.hidden) return;
    const current = generation.current; setBusy(true);
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${school.slug}`);
      if (!deviceId) throw new Error("Vault device session expired.");
      const payload = await decryptContactPayload({ key: vaultKey, schoolId: school.id, recordId: item.encrypted.id, keyVersion: item.encrypted.keyVersion, ciphertext: item.encrypted.ciphertext, nonce: item.encrypted.nonce });
      const value = payload[item.binding.field as keyof typeof payload];
      if (typeof value !== "string" || !value.trim()) throw new Error("The requested encrypted field is empty.");
      const expiresAt = contactDeliveryExpiry(25_000, Date.parse(item.binding.expiresAt));
      const binding = { ...item.binding, expiresAt };
      const encrypted = await encryptContactDelivery({ publicKeyJwk: item.publicKeyJwk, binding, value });
      if (current !== generation.current || document.hidden) return;
      const response = await fetch("/api/v1/contact-delivery", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "x-school-slug": school.slug, "x-vault-device-id": deviceId }, body: JSON.stringify({ action: "deliver", input: { requestId: item.requestId, keyVersion: item.encrypted.keyVersion, expiresAt: binding.expiresAt, ...encrypted } }) });
      const body = await response.json();
      if (current !== generation.current || document.hidden) return;
      if (!response.ok) throw new Error(body.message || "Encrypted delivery failed.");
      setItems(currentItems => currentItems.filter(request => request.requestId !== item.requestId));
      toast.success("One protected field was encrypted for the requesting session.");
    } catch (error) { if (current === generation.current && !document.hidden) toast.error(error instanceof Error ? error.message : "Encrypted delivery failed."); }
    finally { if (current === generation.current) setBusy(false); }
  }
  return <Card className="border-border/70 shadow-sm"><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-primary"/>Encrypted contact delivery</CardTitle><CardDescription>Decrypt only the requested field in this authorized Principal browser, then re-encrypt it to the requesting staff session.</CardDescription></div>{vaultKey ? <Button variant="outline" size="sm" onClick={lock}><LockKeyhole className="size-4"/>Lock</Button> : null}</div></CardHeader><CardContent className="space-y-3">{!vaultKey ? <Button disabled={busy} onClick={() => void unlock()}><KeyRound className="size-4"/>Unlock delivery inbox</Button> : <><div className="flex items-center justify-between"><p className="text-sm font-semibold">{items.length} pending request{items.length === 1 ? "" : "s"}</p><Button variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}><RefreshCw className="size-4"/>Refresh</Button></div>{items.length ? items.map(item => <div key={item.requestId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="text-sm font-semibold">{item.requesterName} · {item.requesterRole.replaceAll("_", " ").toLowerCase()}</p><p className="text-sm">{item.studentName} · Reason: {item.reason.replaceAll("_", " ").toLowerCase()}</p><p className="text-sm font-semibold">Requested field: {item.binding.field.replaceAll(/([A-Z])/g," $1").toLowerCase()}</p><p className="text-xs text-muted-foreground">Student reference {item.binding.studentId} · key version {item.binding.keyVersion}</p></div><Button size="sm" disabled={busy} onClick={() => void deliver(item)}><Send className="size-4"/>Encrypt and deliver</Button></div>) : <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">No active encrypted reveal requests.</p>}</>}</CardContent></Card>;
}
