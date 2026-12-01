"use client";

import { useState } from "react";
import { KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createRecoveryEnvelope, generateContactVaultKey, generateDeviceKeyPair, publicKeyFingerprint, recoverVaultKey, vaultKeyVerifier, wrapVaultKeyForDevice } from "./vault-crypto";
import { storeDeviceKeyPair } from "./vault-device-store";

type VaultSnapshot = {
  vault: null | { status: string; algorithm: string; activeKeyVersion: number; recoveryVerifiedAt: string | Date | null };
  devices: Array<{ id: string; name: string; status: string; publicKeyFingerprint: string }>;
  recovery: Array<{ id: string; label: string; verifiedAt: string | Date | null }>;
};

type PendingRecovery = { id: string; label: string; code: string; envelope: { label: string; ciphertext: string; nonce: string; salt: string; iterations: number } };

export function VaultActivationPanel({ schoolSlug, initialSnapshot }: { schoolSlug: string; initialSnapshot: VaultSnapshot }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery[]>([]);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const response = await fetch("/api/v1/vault/status", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
    const payload = await response.json();
    if (response.ok) setSnapshot(payload.data);
  }
  async function activate() {
    setBusy(true);
    try {
      const [deviceKeys, vaultKey] = await Promise.all([generateDeviceKeyPair(), generateContactVaultKey()]);
      const publicKeyJwk = await crypto.subtle.exportKey("jwk", deviceKeys.publicKey);
      const [fingerprint, wrappedKey, verifier, first, second] = await Promise.all([
        publicKeyFingerprint(publicKeyJwk), wrapVaultKeyForDevice(vaultKey, deviceKeys.publicKey), vaultKeyVerifier(vaultKey),
        createRecoveryEnvelope(vaultKey, "Principal offline copy"), createRecoveryEnvelope(vaultKey, "School safe copy"),
      ]);
      const response = await fetch("/api/v1/vault/activate", { method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ keyVerifier: verifier, device: { name: navigator.platform || "School browser", platform: "WEB", publicKeyJwk, publicKeyFingerprint: fingerprint, wrappedKey }, recoveryEnvelopes: [first.envelope, second.envelope] }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not initialize the vault.");
      setPendingRecovery(payload.data.recovery.map((item: { id: string; label: string }, index: number) => ({ ...item, code: index === 0 ? first.code : second.code, envelope: index === 0 ? first.envelope : second.envelope })));
      await storeDeviceKeyPair(payload.data.deviceId, deviceKeys);
      window.localStorage.setItem(`schooldb-vault-device:${schoolSlug}`, payload.data.deviceId);
      await refresh();
      toast.success("Vault initialized. Save and test both recovery codes.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not initialize the vault."); }
    finally { setBusy(false); }
  }
  async function verifyRecovery() {
    setBusy(true);
    try {
      for (const recovery of pendingRecovery) {
        const recoveredKey = await recoverVaultKey(recovery.code, recovery.envelope);
        const verifier = await vaultKeyVerifier(recoveredKey);
        const response = await fetch("/api/v1/vault/recovery/verify", { method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ recoveryEnvelopeId: recovery.id, keyVerifier: verifier }) });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || `Recovery test failed for ${recovery.label}.`);
      }
      setPendingRecovery([]);
      await refresh();
      toast.success("Both recovery arrangements verified. Contact Vault activated.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Recovery verification failed."); }
    finally { setBusy(false); }
  }
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5"/>Private Data Vault</CardTitle><CardDescription>The raw school key is generated locally and never sent to SchoolDB.</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="rounded-2xl border p-4 text-sm"><p><strong>Status:</strong> {snapshot.vault?.status ?? "Not initialized"}</p><p className="mt-1 text-muted-foreground">Authorized devices: {snapshot.devices.filter((device)=>device.status==="APPROVED").length} · Verified recovery copies: {snapshot.recovery.filter((item)=>item.verifiedAt).length}</p></div>
    {!snapshot.vault && <Button disabled={busy} onClick={()=>void activate()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}Initialize Contact Vault</Button>}
    {pendingRecovery.length>0&&<div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><p className="font-bold">Save both recovery codes offline now</p><p className="text-sm">They are shown only in this browser session. Store them in two separate school-controlled locations.</p>{pendingRecovery.map(item=><div key={item.id} className="rounded-xl bg-white p-3"><p className="text-xs font-semibold">{item.label}</p><code className="mt-1 block break-all text-xs">{item.code}</code></div>)}<Button disabled={busy} onClick={()=>void verifyRecovery()}>I saved both - test recovery</Button></div>}
    {snapshot.vault?.status==="ACTIVE"&&<p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">Recovery is verified. This device can unlock encrypted contact records using its non-exportable private key.</p>}
  </CardContent></Card>;
}
