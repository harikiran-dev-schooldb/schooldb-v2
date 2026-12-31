"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Laptop,
  LoaderCircle,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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

  useEffect(() => {
    const conceal = () => {
      setShowCodes(false);
      setRecoveryInputs({});
      setLostDeviceRecoveryCode("");
    };
    const hide = () => { if (document.hidden) conceal(); };
    window.addEventListener("pagehide", conceal);
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("pagehide", conceal); document.removeEventListener("visibilitychange", hide); };
  }, []);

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
      setShowCodes(!document.hidden);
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
      setShowCodes(!document.hidden);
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
      setShowCodes(!document.hidden);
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
  const approvedDeviceCount = snapshot.devices.filter((device) => device.status === "APPROVED").length;
  const activeDevices = snapshot.devices.filter((device) => device.status !== "REVOKED");
  const isCurrentBrowserApproved = Boolean(localDeviceId && snapshot.currentUserDeviceIds.includes(localDeviceId));
  const isCurrentBrowserPending = Boolean(localDeviceId && snapshot.currentUserPendingDeviceIds.includes(localDeviceId));
  const isVaultActive = snapshot.vault?.status === "ACTIVE";
  const isPendingRecovery = snapshot.vault?.status === "PENDING_RECOVERY";
  const shortFingerprint = (fp: string) => fp.length > 16 ? `${fp.slice(0, 8)}…${fp.slice(-8)}` : fp;
  const statusLabel = !snapshot.vault
    ? "Not set up"
    : isPendingRecovery
      ? "Backup verification needed"
      : verifiedRecoveryCount < 2
        ? "Backup codes incomplete"
        : "Protected & Active";
  const statusVariant = isVaultActive && verifiedRecoveryCount >= 2 ? "success" : "warning";

  return (
    <Card className="overflow-hidden border-border/70 shadow-sm">
      <CardHeader className="border-b bg-gradient-to-r from-primary/[0.06] via-card to-emerald-500/[0.04] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <KeyRound className="size-5" />
            </span>
            <div>
              <CardTitle className="text-lg">School Encryption &amp; Approved Computers</CardTitle>
              <CardDescription className="mt-0.5 max-w-xl">
                Only your approved school computers can unlock encrypted student contacts. SchoolDB never receives your school&apos;s secret key.
              </CardDescription>
            </div>
          </div>
          <Badge variant={statusVariant} className="gap-1.5 px-3 py-1">
            {statusVariant === "success" ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            {statusLabel}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-5 sm:p-6">
        {/* Clean 3-metric organization summary */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border bg-muted/20 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Encryption Key</p>
            <p className="mt-1.5 text-xl font-bold tabular-nums">
              {snapshot.vault ? `Active (v${snapshot.vault.activeKeyVersion})` : "Not created"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Created inside your browser</p>
          </div>
          <div className="rounded-2xl border bg-muted/20 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Approved Computers</p>
            <p className="mt-1.5 text-xl font-bold tabular-nums">
              {approvedDeviceCount} {approvedDeviceCount === 1 ? "computer" : "computers"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {approvedDeviceCount >= 2 ? "Backup computer ready" : "Recommend adding a backup"}
            </p>
          </div>
          <div className="rounded-2xl border bg-muted/20 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Offline Backup Codes</p>
            <p className="mt-1.5 text-xl font-bold tabular-nums">{verifiedRecoveryCount} of 2 verified</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {verifiedRecoveryCount >= 2 ? "Stored safely offline" : "Save both codes offline"}
            </p>
          </div>
        </div>

        {/* This browser's status — clear one-glance answer */}
        {isVaultActive ? (
          <div
            className={
              isCurrentBrowserApproved
                ? "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-sm text-emerald-950 dark:text-emerald-100"
                : isCurrentBrowserPending
                  ? "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 text-sm text-amber-950 dark:text-amber-100"
                  : "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/[0.05] p-4 text-sm"
            }
          >
            <div className="flex items-start gap-3">
              {isCurrentBrowserApproved ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : isCurrentBrowserPending ? (
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <Lock className="mt-0.5 size-5 shrink-0 text-primary" />
              )}
              <div>
                <p className="font-semibold">
                  {isCurrentBrowserApproved
                    ? "This computer is approved"
                    : isCurrentBrowserPending
                      ? "Waiting for approval from your other computer"
                      : "This computer is not approved yet"}
                </p>
                <p className="mt-0.5 text-xs leading-5 opacity-85">
                  {isCurrentBrowserApproved
                    ? "You can unlock encrypted contacts, approve new computers, and review staff requests on this browser. Do not clear browser storage."
                    : isCurrentBrowserPending
                      ? `Open this page on an already approved Principal computer, match code ${shortFingerprint(snapshot.devices.find((device) => device.id === localDeviceId)?.publicKeyFingerprint ?? "")}, and click Approve.`
                      : "To use encrypted contacts on this computer, request approval below and confirm it from an already approved Principal computer."}
                </p>
              </div>
            </div>
            {!isCurrentBrowserApproved && !isCurrentBrowserPending ? (
              <Button disabled={busy} onClick={() => void requestDevice()}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Laptop className="size-4" />}
                Request approval for this computer
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* First-time setup */}
        {!snapshot.vault ? (
          <div className="space-y-4 rounded-2xl border border-primary/20 bg-primary/[0.04] p-5">
            <div>
              <h3 className="text-base font-bold">Ready to turn on school encryption?</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Do this once on your main school computer. Your browser will create a private school key and give you <strong>2 offline backup codes</strong> to store safely (one with the Principal, one in the school safe).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled={busy} onClick={() => void activate()}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                Set up school encryption
              </Button>
              <span className="text-xs text-muted-foreground">Takes about 2 minutes · One-time setup</span>
            </div>
          </div>
        ) : null}

        {/* Pending initial recovery setup */}
        {isPendingRecovery && pendingRecovery.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4">
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">Finish saving your 2 backup codes</p>
              <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-100/75">
                Use the same browser where you started setup and enter both offline codes to activate encryption.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => void resumePendingRecovery()}>
                Verify backup codes
              </Button>
              {!replacementDraft && isCurrentBrowserApproved ? (
                <Button variant="outline" disabled={busy} onClick={() => void regeneratePendingRecovery()}>
                  Create new codes
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {recoveryError ? (
          <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-950 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-100">
            {recoveryError}
          </p>
        ) : null}

        {/* Guided 2-code backup save & verification */}
        {pendingRecovery.length > 0 ? (
          <div className="space-y-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-bold">
                  {showCodes ? "Step 1 of 2: Write down both backup codes" : "Step 2 of 2: Re-enter both codes to confirm"}
                </p>
                <p className="mt-0.5 text-xs leading-5 opacity-90">
                  Keep Copy 1 and Copy 2 in <strong>two separate offline places</strong>. Never send them on WhatsApp, email, or screenshots.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {pendingRecovery.map((item, idx) => (
                <div key={item.id} className="rounded-xl border border-amber-200 bg-white p-3.5 dark:border-amber-500/20 dark:bg-card">
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    Copy {idx + 1}: {item.label}
                  </p>
                  {showCodes ? (
                    <code className="mt-2 block break-all rounded-lg bg-muted px-2.5 py-2 font-mono text-xs text-foreground">
                      {item.code}
                    </code>
                  ) : (
                    <Input
                      className="mt-2"
                      type="password"
                      autoComplete="off"
                      placeholder={`Enter ${item.label}`}
                      aria-label={`Re-enter ${item.label}`}
                      value={recoveryInputs[item.id] ?? ""}
                      onChange={(e) => setRecoveryInputs((current) => ({ ...current, [item.id]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {showCodes ? (
                <Button disabled={busy} onClick={() => setShowCodes(false)}>
                  I saved both codes — continue to verify
                </Button>
              ) : (
                <Button disabled={busy || pendingRecovery.some((item) => !(recoveryInputs[item.id] ?? "").trim())} onClick={() => void verifyRecovery()}>
                  {busy ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  Verify &amp; activate encryption
                </Button>
              )}
              {!showCodes && pendingRecovery.every((item) => item.code) ? (
                <Button variant="outline" disabled={busy} onClick={() => { setRecoveryInputs({}); setRecoveryError(""); setShowCodes(!document.hidden); }}>
                  Show codes again
                </Button>
              ) : null}
              {replacementDraft ? (
                <Button variant="ghost" disabled={busy} onClick={() => { setReplacementDraft(null); setPendingRecovery([]); setRecoveryInputs({}); setRecoveryError(""); }}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Active lost-device recovery form */}
        {recoveryOptions.length > 0 ? (
          <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100">
            <div>
              <p className="font-bold">Recover access with an offline backup code</p>
              <p className="mt-0.5 text-xs leading-5 opacity-90">
                Your code stays inside this browser and is never sent to SchoolDB. Old computers will be removed only after you verify 2 new backup codes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {recoveryOptions.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={selectedRecoveryId === item.id ? "default" : "outline"}
                  disabled={busy}
                  onClick={() => setSelectedRecoveryId(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <Input
              type="password"
              autoComplete="off"
              aria-label="Offline recovery code"
              placeholder="Enter your 43-character offline backup code"
              value={lostDeviceRecoveryCode}
              onChange={(event) => setLostDeviceRecoveryCode(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" disabled={busy || !selectedRecoveryId || !lostDeviceRecoveryCode.trim()} onClick={() => void recoverLostDevice()}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                Continue &amp; create new backup codes
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => { setRecoveryOptions([]); setSelectedRecoveryId(""); setRecoveryKeyVersion(null); setLostDeviceRecoveryCode(""); }}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {/* Clean approved & pending computers list */}
        {activeDevices.length > 0 ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">School computers ({activeDevices.length})</p>
              <span className="text-xs text-muted-foreground">Match the verification code before approving</span>
            </div>
            <div className="grid gap-2.5">
              {activeDevices.map((device) => (
                <div key={device.id} className="rounded-2xl border bg-card p-3.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Laptop className="size-4 text-muted-foreground" />
                      <span className="font-semibold">{device.name}</span>
                      <Badge variant={device.status === "APPROVED" ? "success" : "warning"}>
                        {device.status === "APPROVED" ? "Approved" : "Waiting"}
                      </Badge>
                      {device.id === localDeviceId ? (
                        <Badge variant="outline">This computer</Badge>
                      ) : null}
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Code: {shortFingerprint(device.publicKeyFingerprint)}
                    </span>
                  </div>

                  <details className="mt-2 text-xs text-muted-foreground">
                    <summary className="cursor-pointer hover:text-foreground">View full SHA-256 verification code</summary>
                    <p className="mt-1 break-all rounded-lg bg-muted/60 p-2 font-mono text-[11px]">
                      {device.publicKeyFingerprint}
                    </p>
                  </details>

                  {device.status === "PENDING" && device.publicKeyJwk ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                      {isCurrentBrowserApproved ? (
                        <Button size="sm" disabled={busy} onClick={() => void approveDevice(device)}>
                          <CheckCircle2 className="size-3.5" />
                          Approve this computer
                        </Button>
                      ) : null}
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void revokeDevice(device.id)}>
                        Cancel request
                      </Button>
                    </div>
                  ) : null}

                  {device.status === "APPROVED" && approvedDeviceCount > 1 ? (
                    revokeId === device.id ? (
                      <div className="mt-3 space-y-2 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-3 text-xs">
                        <p>Removing this computer stops future unlocks. It cannot erase keys already copied from it.</p>
                        <div className="flex gap-2">
                          <Button size="sm" variant="destructive" disabled={busy} onClick={() => void revokeDevice(device.id)}>
                            Yes, remove computer
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setRevokeId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex justify-end">
                        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => setRevokeId(device.id)}>
                          Remove computer
                        </Button>
                      </div>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Emergency & recovery actions tucked neatly away so routine use stays calm */}
        {isVaultActive && recoveryOptions.length === 0 && pendingRecovery.length === 0 ? (
          <details
            open={verifiedRecoveryCount < 2}
            className={
              verifiedRecoveryCount < 2
                ? "rounded-2xl border border-red-300 bg-red-50/70 p-4 text-red-950 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-100"
                : "rounded-2xl border border-dashed bg-muted/15 p-4"
            }
          >
            <summary className="cursor-pointer text-sm font-semibold">
              {verifiedRecoveryCount < 2
                ? "Action needed: Complete your 2 offline backup codes"
                : "Emergency recovery: Lost computer or replace backup codes"}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border bg-background p-3.5 text-foreground">
                <p className="text-sm font-semibold">Lost every approved computer?</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  Use 1 offline backup code to set up a new computer and replace old codes.
                </p>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void beginLostDeviceRecovery()}>
                  <KeyRound className="size-3.5" />
                  Recover with backup code
                </Button>
              </div>
              {isCurrentBrowserApproved ? (
                <div className="space-y-2 rounded-xl border bg-background p-3.5 text-foreground">
                  <p className="text-sm font-semibold">Backup codes exposed or missing?</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Create 2 fresh offline codes. Old codes stay active until you verify the new ones.
                  </p>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void replaceRecoveryCopies()}>
                    <ShieldCheck className="size-3.5" />
                    Create new backup codes
                  </Button>
                </div>
              ) : null}
            </div>
          </details>
        ) : null}

        {revokedDevices.length > 0 ? (
          <details className="rounded-2xl border p-3.5 text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
              Past removed computers ({revokedDevices.length})
            </summary>
            <div className="mt-2.5 space-y-2">
              {revokedDevices.map((device) => (
                <div key={device.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                  <span className="font-medium">
                    {device.name} · Removed{device.id === localDeviceId ? " · This computer" : ""}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {shortFingerprint(device.publicKeyFingerprint)}
                  </span>
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
