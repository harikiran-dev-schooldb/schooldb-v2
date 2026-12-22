"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { KeyRound, Laptop, LoaderCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createRecoveryEnvelope, generateContactVaultKey, generateDeviceKeyPair, publicKeyFingerprint, recoverVaultKey, recoveryEnvelopeProof, rewrapVaultKeyForDevice, unwrapVaultKeyForDevice, vaultKeyVerifier, wrapVaultKeyForDevice } from "./vault-crypto";
import { loadDeviceKeyPair, storeDeviceKeyPair } from "./vault-device-store";

export type VaultSnapshot = {
  vault: null | { status: string; algorithm: string; activeKeyVersion: number; recoveryVerifiedAt: string | Date | null };
  devices: Array<{ id: string; name: string; platform: string; status: string; publicKeyJwk: JsonWebKey | null; publicKeyFingerprint: string }>;
  recovery: Array<{ id: string; label: string; verifiedAt: string | Date | null }>;
  currentUserDeviceIds: string[];
  currentUserPendingDeviceIds: string[];
};

type PendingRecovery = { id: string; label: string; code: string; envelope: { label: string; ciphertext: string; nonce: string; salt: string; iterations: number } };
type ReplacementDraft = { endpoint: string; body: Record<string, unknown>; deviceId?: string; deviceKeys?: CryptoKeyPair; verifier: string };
type RecoveryOption = { id: string; label: string; ciphertext: string; nonce: string; salt: string; iterations: number };

export function VaultActivationPanel({ schoolSlug, initialSnapshot, onSnapshotChange }: { schoolSlug: string; initialSnapshot: VaultSnapshot; onSnapshotChange?: (snapshot: VaultSnapshot) => void }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery[]>([]);
  const [replacementDraft, setReplacementDraft] = useState<ReplacementDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [recoveryInputs, setRecoveryInputs] = useState<Record<string, string>>({});
  const [showCodes, setShowCodes] = useState(true);
  const [recoveryError, setRecoveryError] = useState("");
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [recoveryOptions, setRecoveryOptions] = useState<RecoveryOption[]>([]);
  const [selectedRecoveryId, setSelectedRecoveryId] = useState("");
  const [lostDeviceRecoveryCode, setLostDeviceRecoveryCode] = useState("");
  const [recoveryKeyVersion, setRecoveryKeyVersion] = useState<number | null>(null);
  const storageKey = `schooldb-vault-device:${schoolSlug}`;
  const subscribeToDevice = useCallback((onChange: () => void) => {
    window.addEventListener("storage", onChange);
    window.addEventListener("schooldb-vault-device-change", onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener("schooldb-vault-device-change", onChange);
    };
  }, []);
  const readDevice = useCallback(() => window.localStorage.getItem(storageKey), [storageKey]);
  const localDeviceId = useSyncExternalStore(subscribeToDevice, readDevice, () => null);
  const verifiedRecoveryCount = snapshot.recovery.filter((item) => item.verifiedAt).length;
  const revokedDevices = snapshot.devices.filter(device => device.status === "REVOKED");
  function storeLocalDevice(id: string | null) {
    if (id) window.localStorage.setItem(storageKey, id);
    else window.localStorage.removeItem(storageKey);
    window.dispatchEvent(new Event("schooldb-vault-device-change"));
  }
  async function refresh() {
    const response = await fetch("/api/v1/vault/status", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
    const payload = await response.json();
    if (response.ok) {
      setSnapshot(payload.data);
      onSnapshotChange?.(payload.data);
    }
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
      setPendingRecovery(payload.data.recovery.map((item: { id: string; label: string }) => {
        const match = [first, second].find(candidate => candidate.envelope.label === item.label);
        if (!match) throw new Error("Recovery copy label did not match. Resume setup on this browser.");
        return { ...item, code: match.code, envelope: match.envelope };
      }));
      await storeDeviceKeyPair(payload.data.deviceId, deviceKeys);
      storeLocalDevice(payload.data.deviceId);
      await refresh();
      toast.success("Vault initialized. Save and test both recovery codes.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not initialize the vault."); }
    finally { setBusy(false); }
  }
  async function requestDevice() {
    setBusy(true);
    try {
      const deviceKeys = await generateDeviceKeyPair();
      const publicKeyJwk = await crypto.subtle.exportKey("jwk", deviceKeys.publicKey);
      const publicKeyFingerprintValue = await publicKeyFingerprint(publicKeyJwk);
      const response = await fetch("/api/v1/vault/devices/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug },
        body: JSON.stringify({ name: navigator.platform || "School browser", platform: "WEB", publicKeyJwk, publicKeyFingerprint: publicKeyFingerprintValue }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not request device approval.");
      await storeDeviceKeyPair(payload.data.deviceId, deviceKeys);
      storeLocalDevice(payload.data.deviceId);
      await refresh();
      toast.success("Approval requested. Open this page on an authorized Principal browser to approve it.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not request device approval."); }
    finally { setBusy(false); }
  }
  async function approveDevice(device: VaultSnapshot["devices"][number]) {
    setBusy(true);
    try {
      if (!localDeviceId || !snapshot.currentUserDeviceIds.includes(localDeviceId)) throw new Error("Use an already authorized Principal browser to approve this request.");
      if (!device.publicKeyJwk) throw new Error("The pending device public key is unavailable.");
      const localKeys = await loadDeviceKeyPair(localDeviceId);
      if (!localKeys) throw new Error("This browser's vault private key is missing. Use another authorized browser.");
      const unlockResponse = await fetch("/api/v1/vault/unlock", { headers: { "x-school-slug": schoolSlug, "x-vault-device-id": localDeviceId }, cache: "no-store" });
      const unlockPayload = await unlockResponse.json();
      if (!unlockResponse.ok) throw new Error(unlockPayload.message || "Could not unlock the active vault key.");
      const targetPublicKey = await crypto.subtle.importKey("jwk", device.publicKeyJwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
      const wrappedKey = await rewrapVaultKeyForDevice(unlockPayload.data.wrappedKey, localKeys.privateKey, targetPublicKey);
      const response = await fetch(`/api/v1/vault/devices/${encodeURIComponent(device.id)}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug, "x-vault-device-id": localDeviceId },
        body: JSON.stringify({ wrappedKey, publicKeyFingerprint: device.publicKeyFingerprint, keyVersion: unlockPayload.data.keyVersion }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not approve the device.");
      await refresh();
      toast.success("Vault device approved. The new browser can now unlock encrypted contacts.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not approve the device."); }
    finally { setBusy(false); }
  }
  async function beginLostDeviceRecovery() {
    setBusy(true);
    try {
      const response = await fetch("/api/v1/vault/recovery/options", { headers: { "x-school-slug": schoolSlug }, cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not load recovery arrangements.");
      setRecoveryOptions(payload.data.recovery);
      setSelectedRecoveryId(payload.data.recovery[0]?.id ?? "");
      setRecoveryKeyVersion(payload.data.keyVersion);
      setLostDeviceRecoveryCode("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load recovery arrangements."); }
    finally { setBusy(false); }
  }
  async function recoverLostDevice() {
    setBusy(true);
    try {
      const selected = recoveryOptions.find((item) => item.id === selectedRecoveryId);
      const code = lostDeviceRecoveryCode.trim();
      if (!selected || !recoveryKeyVersion || !code) throw new Error("Choose a recovery copy and enter its offline code.");
      let recoveredKey: CryptoKey;
      try { recoveredKey = await recoverVaultKey(code, selected); }
      catch { throw new Error("The offline recovery code did not match the selected recovery copy."); }
      const [deviceKeys, first, second] = await Promise.all([
        generateDeviceKeyPair(),
        createRecoveryEnvelope(recoveredKey, "Principal offline copy"),
        createRecoveryEnvelope(recoveredKey, "School safe copy"),
      ]);
      const publicKeyJwk = await crypto.subtle.exportKey("jwk", deviceKeys.publicKey);
      const [fingerprint, wrappedKey, verifier, proof] = await Promise.all([
        publicKeyFingerprint(publicKeyJwk),
        wrapVaultKeyForDevice(recoveredKey, deviceKeys.publicKey),
        vaultKeyVerifier(recoveredKey),
        recoveryEnvelopeProof(code, selected),
      ]);
      setReplacementDraft({ endpoint: "/api/v1/vault/recovery/enroll", deviceKeys, verifier, body: {
        recoveryEnvelopeId: selected.id, keyVersion: recoveryKeyVersion, keyVerifier: verifier, proof,
        device: { name: navigator.platform || "Recovered school browser", platform: "WEB", publicKeyJwk, publicKeyFingerprint: fingerprint, wrappedKey },
        replacementRecoveryEnvelopes: [first.envelope, second.envelope],
      } });
      setPendingRecovery([first, second].map((item, index) => ({ id: String(index), label: item.envelope.label, code: item.code, envelope: item.envelope })));
      setShowCodes(true);
      setRecoveryInputs({});
      setRecoveryOptions([]);
      setSelectedRecoveryId("");
      setRecoveryKeyVersion(null);
      setLostDeviceRecoveryCode("");
      toast.success("Save and re-enter both replacement codes before revoking old devices.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not recover vault access."); }
    finally { setBusy(false); }
  }
  async function replaceRecoveryCopies() {
    setBusy(true);
    try {
      if (!localDeviceId || !snapshot.currentUserDeviceIds.includes(localDeviceId)) throw new Error("Use an authorized Principal browser to replace recovery copies.");
      const localKeys = await loadDeviceKeyPair(localDeviceId);
      if (!localKeys) throw new Error("This browser's vault private key is missing. Use lost-device recovery instead.");
      const unlockResponse = await fetch("/api/v1/vault/unlock", { headers: { "x-school-slug": schoolSlug, "x-vault-device-id": localDeviceId }, cache: "no-store" });
      const unlockPayload = await unlockResponse.json();
      if (!unlockResponse.ok) throw new Error(unlockPayload.message || "Could not unlock the active vault key.");
      const vaultKey = await unwrapVaultKeyForDevice(unlockPayload.data.wrappedKey, localKeys.privateKey, true);
      const [first, second, verifier] = await Promise.all([
        createRecoveryEnvelope(vaultKey, "Principal offline copy"),
        createRecoveryEnvelope(vaultKey, "School safe copy"),
        vaultKeyVerifier(vaultKey),
      ]);
      setReplacementDraft({ endpoint: "/api/v1/vault/recovery/rotate", deviceId: localDeviceId, verifier, body: { keyVersion: unlockPayload.data.keyVersion, keyVerifier: verifier, replacementRecoveryEnvelopes: [first.envelope, second.envelope] } });
      setPendingRecovery([first, second].map((item, index) => ({ id: String(index), label: item.envelope.label, code: item.code, envelope: item.envelope })));
      setShowCodes(true);
      setRecoveryInputs({});
      toast.success("Save and re-enter both new codes. Existing recovery copies remain valid until confirmation.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not replace recovery copies."); }
    finally { setBusy(false); }
  }
  async function regeneratePendingRecovery() {
    setBusy(true);
    setRecoveryError("");
    try {
      if (!localDeviceId || !snapshot.currentUserDeviceIds.includes(localDeviceId)) throw new Error("Use the original authorized Principal browser.");
      const localKeys=await loadDeviceKeyPair(localDeviceId);
      if (!localKeys) throw new Error("The original browser private key is missing. Do not clear browser data.");
      const response=await fetch("/api/v1/vault/recovery/pending",{headers:{"x-school-slug":schoolSlug,"x-vault-device-id":localDeviceId},cache:"no-store"});
      const payload=await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not load pending recovery.");
      if (snapshot.vault?.status!=="PENDING_RECOVERY" || payload.data.keyVersion!==snapshot.vault.activeKeyVersion || payload.data.recovery.length!==2) throw new Error("Initial recovery setup changed. Refresh the page.");
      const key=await unwrapVaultKeyForDevice(payload.data.wrappedKey,localKeys.privateKey,true);
      const [first,second,verifier]=await Promise.all([
        createRecoveryEnvelope(key,"Principal offline copy"),
        createRecoveryEnvelope(key,"School safe copy"),
        vaultKeyVerifier(key),
      ]);
      setReplacementDraft({endpoint:"/api/v1/vault/recovery/pending",deviceId:localDeviceId,verifier,body:{
        keyVersion:payload.data.keyVersion,keyVerifier:verifier,
        expectedRecoveryIds:payload.data.recovery.map((item:RecoveryOption)=>item.id),
        replacementRecoveryEnvelopes:[first.envelope,second.envelope],
      }});
      setPendingRecovery([first,second].map((item,index)=>({id:String(index),label:item.envelope.label,code:item.code,envelope:item.envelope})));
      setRecoveryInputs({});
      setShowCodes(true);
      toast.success("Save both new codes privately. Old recovery copies are unchanged until verification.");
    } catch(error) {
      const message=error instanceof Error && error.message.trim()?error.message:"Could not regenerate pending recovery codes.";
      setRecoveryError(message);
      toast.error(message);
    } finally {setBusy(false);}
  }
  async function resumePendingRecovery() {
    setBusy(true);
    setRecoveryError("");
    try {
      if (!localDeviceId || !snapshot.currentUserDeviceIds.includes(localDeviceId)) throw new Error("Use the original authorized Principal browser.");
      if (!await loadDeviceKeyPair(localDeviceId)) throw new Error("The original browser private key is missing.");
      const response = await fetch("/api/v1/vault/recovery/pending", { headers: { "x-school-slug": schoolSlug, "x-vault-device-id": localDeviceId }, cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not resume recovery setup.");
      if (payload.data.keyVersion !== snapshot.vault?.activeKeyVersion || payload.data.recovery.length !== 2) throw new Error("Initial recovery setup changed. Refresh the page.");
      setPendingRecovery(payload.data.recovery.map((item: RecoveryOption) => ({ id: item.id, label: item.label, code: "", envelope: item })));
      setRecoveryInputs({});
      setShowCodes(false);
      setReplacementDraft(null);
    } catch (error) {
      const message = error instanceof Error && error.message.trim() ? error.message : "Could not resume recovery setup.";
      setRecoveryError(message);
      toast.error(message);
    } finally { setBusy(false); }
  }
  async function verifyRecovery() {
    setBusy(true);
    setRecoveryError("");
    try {
      if (pendingRecovery.length !== 2) throw new Error("Both recovery copies are required.");
      const tested = await Promise.all(pendingRecovery.map(async recovery => {
        const code = (recoveryInputs[recovery.id] ?? "").trim();
        if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw new Error(`${recovery.label}: enter the complete 43-character recovery code.`);
        let recoveredKey: CryptoKey;
        try { recoveredKey = await recoverVaultKey(code, recovery.envelope); }
        catch { throw new Error(`${recovery.label}: the code did not match. Check uppercase, lowercase, and similar-looking characters.`); }
        const verifier = await vaultKeyVerifier(recoveredKey);
        if (replacementDraft && verifier !== replacementDraft.verifier) throw new Error(`${recovery.label}: replacement code did not recover the active key.`);
        return { id: recovery.id, label: recovery.label, verifier, proof: await recoveryEnvelopeProof(code, recovery.envelope) };
      }));
      if (tested[0].verifier !== tested[1].verifier) throw new Error("The two recovery copies do not recover the same school key.");
      if (replacementDraft) {
        const replacementProofs = tested.map(item => item.proof);
        if (replacementProofs.length !== 2) throw new Error("Both replacement recovery codes are required.");
        const response = await fetch(replacementDraft.endpoint, { method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug, ...(replacementDraft.deviceId ? { "x-vault-device-id": replacementDraft.deviceId } : {}) }, body: JSON.stringify({ ...replacementDraft.body, replacementProofs }) });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Could not confirm replacement recovery copies.");
        if (replacementDraft.deviceKeys) {
          await storeDeviceKeyPair(payload.data.deviceId, replacementDraft.deviceKeys);
          storeLocalDevice(payload.data.deviceId);
        }
        const initialRegeneration = replacementDraft.endpoint === "/api/v1/vault/recovery/pending";
        setReplacementDraft(null);
        setPendingRecovery([]);
        setRecoveryInputs({});
        await refresh();
        toast.success(initialRegeneration ? "Both new codes verified. Contact Vault activated." : "Both replacement codes verified; recovery arrangements switched.");
        return;
      }
      for (const recovery of tested) {
        const response = await fetch("/api/v1/vault/recovery/verify", { method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug }, body: JSON.stringify({ recoveryEnvelopeId: recovery.id, keyVerifier: recovery.verifier, proof: recovery.proof }) });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || `Recovery test failed for ${recovery.label}.`);
      }
      setPendingRecovery([]);
      setRecoveryInputs({});
      await refresh();
      toast.success("Both recovery arrangements verified. Contact Vault activated.");
    } catch (error) {
      const message = error instanceof Error && error.message.trim() ? error.message : "Recovery verification failed. Check both codes and retry.";
      setRecoveryError(message);
      toast.error(message);
    }
    finally { setBusy(false); }
  }
  async function revokeDevice(id: string) {
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/vault/devices/${encodeURIComponent(id)}/revoke`, { method: "POST", headers: { "x-school-slug": schoolSlug } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not revoke device.");
      if (localDeviceId === id) storeLocalDevice(null);
      setRevokeId(null);
      await refresh();
      toast.success("Vault device revoked.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not revoke device."); }
    finally { setBusy(false); }
  }
  return <Card className="overflow-hidden border-border/70 shadow-sm"><CardHeader className="border-b bg-muted/15"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><KeyRound className="size-4"/></span>Private Data Vault</CardTitle><Badge variant={snapshot.vault?.status==="ACTIVE"?"success":"warning"}>{snapshot.vault?.status?.replaceAll("_"," ") ?? "Not initialized"}</Badge></div><CardDescription>The raw school key is generated locally and never sent to SchoolDB.</CardDescription></CardHeader><CardContent className="space-y-3 p-5 sm:p-6">
    <div className="grid grid-cols-3 gap-2 rounded-2xl border bg-muted/20 p-3 text-center"><div><p className="text-lg font-bold tabular-nums">{snapshot.vault?.activeKeyVersion ?? "—"}</p><p className="text-[11px] text-muted-foreground">Key version</p></div><div className="border-x"><p className="text-lg font-bold tabular-nums">{snapshot.devices.filter((device)=>device.status==="APPROVED").length}</p><p className="text-[11px] text-muted-foreground">Devices</p></div><div><p className="text-lg font-bold tabular-nums">{verifiedRecoveryCount}/2</p><p className="text-[11px] text-muted-foreground">Recovery</p></div></div>
    {!snapshot.vault && <Button disabled={busy} onClick={()=>void activate()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}Initialize Contact Vault</Button>}
    {snapshot.vault?.status === "ACTIVE" && (!localDeviceId || (!snapshot.currentUserDeviceIds.includes(localDeviceId) && !snapshot.currentUserPendingDeviceIds.includes(localDeviceId))) && <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-semibold">Authorize this browser</p><p className="text-sm text-muted-foreground">Create a private key on this browser, then approve its fingerprint from an already authorized Principal browser.</p><Button disabled={busy} variant="outline" onClick={()=>void requestDevice()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<Laptop className="size-4"/>}Request this browser</Button></div>}
    {localDeviceId && snapshot.currentUserPendingDeviceIds.includes(localDeviceId) && <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100">This browser is awaiting approval. Its fingerprint is <strong className="break-all">{snapshot.devices.find((device)=>device.id===localDeviceId)?.publicKeyFingerprint}</strong>. Compare it on an authorized Principal browser before approval and keep this browser&apos;s local data intact.</p>}
    {snapshot.vault?.status==="ACTIVE" && recoveryOptions.length===0 && pendingRecovery.length===0 && <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-semibold">Lost every usable vault device?</p><p className="text-sm text-muted-foreground">Recover access with one verified offline code. Successful recovery revokes previous devices and replaces old codes only after both new codes are saved and verified.</p><Button variant="outline" disabled={busy} onClick={()=>void beginLostDeviceRecovery()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<KeyRound className="size-4"/>}Recover lost-device access</Button></div>}
    {recoveryOptions.length>0 && <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100"><p className="font-bold">Recover vault access</p><p className="text-sm">Choose the offline copy you have. The recovery code is processed in this browser and is never sent to SchoolDB. Old devices are revoked only after both replacement codes are saved and verified.</p><div className="flex flex-wrap gap-2">{recoveryOptions.map((item)=><Button key={item.id} type="button" variant={selectedRecoveryId===item.id?"default":"outline"} disabled={busy} onClick={()=>setSelectedRecoveryId(item.id)}>{item.label}</Button>)}</div><Input type="password" autoComplete="off" aria-label="Offline recovery code" placeholder="Enter offline recovery code" value={lostDeviceRecoveryCode} onChange={(event)=>setLostDeviceRecoveryCode(event.target.value)}/><div className="flex flex-wrap gap-2"><Button variant="destructive" disabled={busy || !selectedRecoveryId || !lostDeviceRecoveryCode.trim()} onClick={()=>void recoverLostDevice()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}Prepare replacement recovery codes</Button><Button variant="ghost" disabled={busy} onClick={()=>{setRecoveryOptions([]);setSelectedRecoveryId("");setRecoveryKeyVersion(null);setLostDeviceRecoveryCode("");}}>Cancel</Button></div></div>}
    {snapshot.vault?.status==="ACTIVE" && pendingRecovery.length===0 && snapshot.currentUserDeviceIds.includes(localDeviceId ?? "") && <div className={`space-y-2 rounded-xl border p-3 ${verifiedRecoveryCount<2 ? "border-red-300 bg-red-50 text-red-950 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-100" : ""}`}><p className="font-bold">{verifiedRecoveryCount<2 ? "Recovery protection is incomplete" : "Replace recovery codes"}</p><p className="text-sm">Create and verify fresh offline recovery copies if the previous codes were exposed. Existing copies remain valid until both new codes are confirmed.</p><Button variant="destructive" disabled={busy} onClick={()=>void replaceRecoveryCopies()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}Create replacement recovery copies</Button></div>}
    {snapshot.vault?.status==="PENDING_RECOVERY" && pendingRecovery.length===0 && <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-semibold">Finish recovery setup</p><p className="text-sm text-muted-foreground">Use the original authorized browser and your two saved offline codes. Signing in again may be required.</p><Button disabled={busy} onClick={()=>void resumePendingRecovery()}>Resume recovery verification</Button></div>}
    {snapshot.vault?.status==="PENDING_RECOVERY" && !replacementDraft && snapshot.currentUserDeviceIds.includes(localDeviceId ?? "") && <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-semibold">Lost or exposed recovery codes?</p><p className="text-sm text-muted-foreground">Generate two fresh codes on this authorized browser. The existing key and old recovery arrangements remain unchanged until you verify both new copies.</p><Button variant="outline" disabled={busy} onClick={()=>void regeneratePendingRecovery()}>{busy?<LoaderCircle className="size-4 animate-spin"/>:<ShieldCheck className="size-4"/>}Regenerate pending recovery codes</Button></div>}
    {recoveryError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-950 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-100">{recoveryError}</p>}
    {pendingRecovery.length>0&&<div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100"><p className="font-bold">Save both recovery codes offline now</p><p className="text-sm">Store both codes in separate school-controlled locations. Do not share screenshots or send them in messages.</p>{pendingRecovery.map(item=><div key={item.id} className="rounded-xl bg-white p-3 dark:bg-card"><p className="text-xs font-semibold">{item.label}</p>{showCodes ? <code className="mt-1 block break-all text-xs">{item.code}</code> : <Input type="password" autoComplete="off" aria-label={`Re-enter ${item.label}`} value={recoveryInputs[item.id] ?? ""} onChange={e=>setRecoveryInputs(current=>({...current,[item.id]:e.target.value}))}/>}</div>)}{showCodes ? <Button disabled={busy} onClick={()=>setShowCodes(false)}>I saved both codes — hide and re-enter</Button> : <Button disabled={busy || pendingRecovery.some(item=>!(recoveryInputs[item.id] ?? "").trim())} onClick={()=>void verifyRecovery()}>Test both recovery codes</Button>}{!showCodes && pendingRecovery.every(item=>item.code) && <Button variant="outline" disabled={busy} onClick={()=>{setRecoveryInputs({});setRecoveryError("");setShowCodes(true);}}>Review original codes privately</Button>}{replacementDraft && <Button variant="ghost" disabled={busy} onClick={()=>{setReplacementDraft(null);setPendingRecovery([]);setRecoveryInputs({});setRecoveryError("");}}>Cancel replacement</Button>}</div>}
    {snapshot.devices.length>0 && <div className="space-y-2"><p className="font-semibold text-sm">Vault devices</p>{snapshot.devices.filter(device=>device.status!=="REVOKED").map(device=><div key={device.id} className="rounded-xl border p-3 text-sm"><p className="font-medium">{device.name} · {device.status}{device.id===localDeviceId && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">This browser</span>}</p><p className="break-all text-xs text-muted-foreground">Fingerprint: {device.publicKeyFingerprint}</p>{device.status==="PENDING" && device.publicKeyJwk && <div className="mt-2 space-y-2"><p className="text-xs text-muted-foreground">Compare this fingerprint with the requesting browser before approval. Approval encrypts the active vault key to that browser.</p><div className="flex flex-wrap gap-2">{snapshot.currentUserDeviceIds.includes(localDeviceId ?? "") && <Button variant="outline" disabled={busy} onClick={()=>void approveDevice(device)}>Approve device</Button>}<Button variant="ghost" disabled={busy} onClick={()=>void revokeDevice(device.id)}>Cancel request</Button></div></div>}{device.status==="APPROVED" && snapshot.devices.filter(d=>d.status==="APPROVED").length>1 && (revokeId===device.id ? <div className="mt-2 space-y-2"><p>Revocation blocks future access but cannot erase previously copied keys or data.</p><Button variant="destructive" disabled={busy} onClick={()=>void revokeDevice(device.id)}>Confirm revoke</Button><Button variant="ghost" onClick={()=>setRevokeId(null)}>Cancel</Button></div> : <Button className="mt-2" variant="outline" disabled={busy} onClick={()=>setRevokeId(device.id)}>Revoke device</Button>)}</div>)}</div>}
    {revokedDevices.length>0 && <details className="rounded-xl border p-3 text-sm"><summary className="cursor-pointer font-medium">Device history ({revokedDevices.length} revoked)</summary><div className="mt-2 space-y-2">{revokedDevices.map(device=><div key={device.id} className="rounded-lg bg-muted/50 p-2"><p>{device.name} · REVOKED{device.id===localDeviceId ? " · This browser" : ""}</p><p className="break-all text-xs text-muted-foreground">{device.publicKeyFingerprint}</p></div>)}</div></details>}
    {snapshot.vault?.status==="ACTIVE"&&verifiedRecoveryCount>=2&&<p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-100">Recovery arrangements have been recorded as verified. Only an authorized browser holding its private key can unlock encrypted contact records.</p>}
  </CardContent></Card>;
}
