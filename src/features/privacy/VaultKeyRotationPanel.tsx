"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { KeyRound, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { decryptModuleContact, encryptModuleContact } from "./module-contact-crypto";
import { moduleContactMatches, moduleContactFields, type ModuleContactType } from "./module-contact-core";
import { contactMigrationMatches } from "./contact-migration-core";
import { createRecoveryEnvelope, decryptContactPayload, encryptContactPayload, generateContactVaultKey, publicKeyFingerprint, recoverVaultKey, recoveryEnvelopeProof, unwrapVaultKeyForDevice, vaultKeyVerifier, wrapVaultKeyForDevice } from "./vault-crypto";
import { loadDeviceKeyPair } from "./vault-device-store";

type RotationStatus = {
  activeKeyVersion: number;
  totalRecords: number;
  incompatibleRecords: number;
  currentDeviceId: string;
  devices: Array<{ id: string; name: string; platform: string; publicKeyJwk: JsonWebKey; publicKeyFingerprint: string }>;
  pending: null | { version: number; readyRecords: number; verifiedRecoveryCopies: number; readyToActivate: boolean };
};

type PendingRecovery = {
  id: string;
  label: string;
  code: string;
  envelope: { label: string; ciphertext: string; nonce: string; salt: string; iterations: number };
};

export function VaultKeyRotationPanel({ schoolSlug, approvedDeviceIds }: { schoolSlug: string; approvedDeviceIds: string[] }) {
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
  const deviceId = useSyncExternalStore(subscribeToDevice, readDevice, () => null);
  const browserApproved = Boolean(deviceId && approvedDeviceIds.includes(deviceId));
  const [status, setStatus] = useState<RotationStatus | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery[]>([]);
  const [showCodes, setShowCodes] = useState(true);
  const [recoveryInputs, setRecoveryInputs] = useState<Record<string, string>>({});
  const [confirmActivate, setConfirmActivate] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);


  useEffect(() => {
    const conceal = () => {
      setShowCodes(false);
      setRecoveryInputs({});
    };
    const hide = () => { if (document.hidden) conceal(); };
    window.addEventListener("pagehide", conceal);
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("pagehide", conceal); document.removeEventListener("visibilitychange", hide); };
  }, []);

  function headers(contentType = false) {
    if (!deviceId || !browserApproved) throw new Error("Use an approved Principal browser to manage key rotation. If this browser was just approved, refresh Privacy & Security.");
    return { ...(contentType ? { "Content-Type": "application/json" } : {}), "x-school-slug": schoolSlug, "x-vault-device-id": deviceId };
  }

  async function loadStatus() {
    const response = await fetch("/api/v1/vault/key-rotation", { headers: headers(), cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Could not load key-rotation status.");
    setStatus(payload.data);
    return payload.data as RotationStatus;
  }

  async function refreshStatus() {
    setBusyAction("status");
    try { await loadStatus(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not load key-rotation status."); }
    finally { setBusyAction(null); }
  }

  async function startRotation() {
    if (!status || status.pending) return;
    setBusyAction("start");
    try {
      if (status.incompatibleRecords) throw new Error("Repair records that are not on the active key before rotation.");
      const newKey = await generateContactVaultKey();
      // Recovery copies must wrap the same newly generated vault key.
      const [principalCopy, schoolCopy, keyVerifier] = await Promise.all([
        createRecoveryEnvelope(newKey, "Principal offline copy"),
        createRecoveryEnvelope(newKey, "School safe copy"),
        vaultKeyVerifier(newKey),
      ]);
      const deviceEnvelopes = await Promise.all(status.devices.map(async (device) => {
        const publicKey = await crypto.subtle.importKey("jwk", device.publicKeyJwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
        if (await publicKeyFingerprint(device.publicKeyJwk) !== device.publicKeyFingerprint) throw new Error(`Device fingerprint changed for ${device.name}.`);
        return { deviceId: device.id, publicKeyFingerprint: device.publicKeyFingerprint, wrappedKey: await wrapVaultKeyForDevice(newKey, publicKey) };
      }));
      const response = await fetch("/api/v1/vault/key-rotation", {
        method: "POST",
        headers: headers(true),
        body: JSON.stringify({ currentKeyVersion: status.activeKeyVersion, keyVerifier, deviceEnvelopes, recoveryEnvelopes: [principalCopy.envelope, schoolCopy.envelope] }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not start key rotation.");
      setPendingRecovery(payload.data.recovery.map((item: { id: string; label: string }) => {
        const match = [principalCopy, schoolCopy].find(copy => copy.envelope.label === item.label);
        if (!match) throw new Error("Recovery copy label did not match. Cancel and restart rotation.");
        return { ...item, code: match.code, envelope: match.envelope };
      }));
      setShowCodes(!document.hidden);
      setRecoveryInputs({});
      await loadStatus();
      toast.success("Pending key created. Save and verify both new recovery codes before re-encrypting records.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not start key rotation."); }
    finally { setBusyAction(null); }
  }

  async function verifyPendingRecovery() {
    setBusyAction("verify");
    try {
      for (const recovery of pendingRecovery) {
        const code = (recoveryInputs[recovery.id] ?? "").trim();
        if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw new Error(`${recovery.label}: enter the complete 43-character recovery code.`);
        let recoveredKey: CryptoKey;
        try { recoveredKey = await recoverVaultKey(code, recovery.envelope); }
        catch { throw new Error(`${recovery.label}: recovery code did not match. Check the saved code.`); }
        const response = await fetch("/api/v1/vault/recovery/verify", {
          method: "POST",
          headers: headers(true),
          body: JSON.stringify({ recoveryEnvelopeId: recovery.id, keyVerifier: await vaultKeyVerifier(recoveredKey), proof: await recoveryEnvelopeProof(code, recovery.envelope) }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || `Recovery verification failed for ${recovery.label}.`);
      }
      setPendingRecovery([]);
      setRecoveryInputs({});
      await loadStatus();
      toast.success("Both pending-key recovery copies are verified.");
    } catch (error) { toast.error(error instanceof Error && error.message ? error.message : "Pending-key recovery verification failed."); }
    finally { setBusyAction(null); }
  }

  async function continueRotation() {
    if (!status?.pending || !deviceId) return;
    setBusyAction("stage");
    try {
      const deviceKeys = await loadDeviceKeyPair(deviceId);
      if (!deviceKeys) throw new Error("This browser's vault private key is unavailable.");
      const activeResponse = await fetch("/api/v1/vault/unlock", { headers: headers(), cache: "no-store" });
      const activePayload = await activeResponse.json();
      if (!activeResponse.ok) throw new Error(activePayload.message || "Could not unlock the active vault key.");
      const activeKey = await unwrapVaultKeyForDevice(activePayload.data.wrappedKey, deviceKeys.privateKey);
      let processed = 0;
      for (let batchNumber = 0; batchNumber < 5; batchNumber += 1) {
        const batchResponse = await fetch("/api/v1/vault/key-rotation/batch", { headers: headers(), cache: "no-store" });
        const batchPayload = await batchResponse.json();
        if (!batchResponse.ok) throw new Error(batchPayload.message || "Could not load a rotation batch.");
        const batch = batchPayload.data as { schoolId: string; activeKeyVersion: number; targetKeyVersion: number; pendingWrappedKey: string; records: Array<{ id: string; studentId: string; ciphertext: string; nonce: string; keyVersion: number; updatedAt: string }> };
        if (batch.schoolId !== activePayload.data.schoolId || batch.activeKeyVersion !== activePayload.data.keyVersion || batch.targetKeyVersion !== status.pending.version) throw new Error("Rotation scope or key changed. Refresh before continuing.");
        if (!batch.records.length) {
          const response = await fetch("/api/v1/vault/key-rotation/module-batch", { headers: headers(), cache: "no-store" });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.message || "Could not load module rotation batch.");
          const next = payload.data as {schoolId:string;activeKeyVersion:number;targetKeyVersion:number;pendingWrappedKey:string;records:Array<{id:string;teacherId:string|null;admissionApplicationId:string|null;admissionEnquiryId:string|null;transportVehicleId:string|null;studentHealthRecordId:string|null;pickupAuthorizationId:string|null;visitorLogId:string|null;supportTicketId:string|null;whatsappRecipientId:string|null;ciphertext:string;nonce:string;updatedAt:string}>};
          if (next.schoolId !== batch.schoolId || next.activeKeyVersion !== batch.activeKeyVersion || next.targetKeyVersion !== batch.targetKeyVersion) throw new Error("Module rotation scope changed.");
          if (!next.records.length) break;
          const newKey = await unwrapVaultKeyForDevice(next.pendingWrappedKey, deviceKeys.privateKey);
          const prepared = await Promise.all(next.records.map(async record=>{
            const sources = ([["Teacher",record.teacherId],["AdmissionApplication",record.admissionApplicationId],["AdmissionEnquiry",record.admissionEnquiryId],["TransportVehicle",record.transportVehicleId],["StudentHealthRecord",record.studentHealthRecordId],["PickupAuthorization",record.pickupAuthorizationId],["VisitorLog",record.visitorLogId],["SupportTicket",record.supportTicketId],["WhatsappRecipient",record.whatsappRecipientId]] as const).filter(item=>item[1]!==null);
            if(sources.length!==1 || !sources[0][1]) throw new Error("Invalid module source.");
            const scope = {schoolId:next.schoolId,type:sources[0][0] as ModuleContactType,sourceId:sources[0][1],recordId:record.id,keyVersion:next.activeKeyVersion};
            const original = await decryptModuleContact(activeKey,scope,record);
            if(!original || typeof original!=="object" || Array.isArray(original)) throw new Error("Invalid module contact payload.");
            const fields=original as Record<string,unknown>;
            // Validate known field names without normalizing or filling omitted nulls.
            const valid = Object.fromEntries(Object.entries(fields).filter(([field,value])=>moduleContactFields(scope.type).includes(field) && typeof value==="string")) as Record<string,string>;
            if(!moduleContactMatches(valid,original))throw new Error("Invalid module contact values.");
            const target={...scope,keyVersion:next.targetKeyVersion};
            const encrypted=await encryptModuleContact(newKey,target,valid);
            return {scope:target,original:valid,request:{id:record.id,sourceUpdatedAt:record.updatedAt,sourceKeyVersion:next.activeKeyVersion,ciphertext:encrypted.ciphertext,nonce:encrypted.nonce}};
          }));
          const stageResponse=await fetch("/api/v1/vault/key-rotation/module-batch",{method:"POST",headers:headers(true),body:JSON.stringify({targetKeyVersion:next.targetKeyVersion,records:prepared.map(item=>item.request)})});
          const stagePayload=await stageResponse.json();
          if(!stageResponse.ok)throw new Error(stagePayload.message||"Module staging failed.");
          const persisted=stagePayload.data.records as Array<typeof prepared[number]["request"] & {stagedUpdatedAt:string}>;
          if(persisted.length!==prepared.length || new Set(persisted.map(item=>item.id)).size!==prepared.length)throw new Error("Incomplete module batch.");
          for(const row of persisted){
            const item=prepared.find(item=>item.request.id===row.id);
            if(!item||item.request.ciphertext!==row.ciphertext||item.request.nonce!==row.nonce||item.request.sourceUpdatedAt!==row.sourceUpdatedAt||item.request.sourceKeyVersion!==row.sourceKeyVersion)throw new Error("Stored module copy changed.");
            if(!moduleContactMatches(item.original,await decryptModuleContact(newKey,item.scope,row)))throw new Error("Stored module copy did not decrypt correctly.");
          }
          const confirmation=await fetch("/api/v1/vault/key-rotation/module-batch",{method:"POST",headers:headers(true),body:JSON.stringify({action:"confirm",targetKeyVersion:next.targetKeyVersion,records:persisted})});
          const receipt=await confirmation.json();
          if(!confirmation.ok||receipt.data?.confirmed!==persisted.length)throw new Error(receipt.message||"Module confirmation failed.");
          processed+=persisted.length;
          continue;
        }
        const pendingKey = await unwrapVaultKeyForDevice(batch.pendingWrappedKey, deviceKeys.privateKey);
        const staged = await Promise.all(batch.records.map(async (record) => {
          const plaintext = await decryptContactPayload({ key: activeKey, schoolId: batch.schoolId, recordId: record.id, keyVersion: record.keyVersion, ciphertext: record.ciphertext, nonce: record.nonce });
          const encrypted = await encryptContactPayload({ key: pendingKey, schoolId: batch.schoolId, recordId: record.id, keyVersion: batch.targetKeyVersion, payload: plaintext });
          const check = await decryptContactPayload({ key: pendingKey, schoolId: batch.schoolId, recordId: record.id, keyVersion: batch.targetKeyVersion, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce });
          if (!contactMigrationMatches(plaintext, check)) throw new Error("Browser verification failed for a rotated contact record.");
          return { id: record.id, studentId: record.studentId, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce, algorithm: encrypted.algorithm, formatVersion: encrypted.formatVersion, sourceKeyVersion: record.keyVersion, sourceUpdatedAt: record.updatedAt };
        }));
        const stageResponse = await fetch("/api/v1/vault/key-rotation/batch", { method: "POST", headers: headers(true), body: JSON.stringify({ targetKeyVersion: batch.targetKeyVersion, records: staged }) });
        const stagePayload = await stageResponse.json();
        if (!stageResponse.ok) throw new Error(stagePayload.message || "Could not stage the rotation batch.");
        const persisted = stagePayload.data.records as Array<typeof staged[number] & { stagedUpdatedAt: string }>;
        if (persisted.length !== staged.length || new Set(persisted.map(item => item.id)).size !== staged.length) throw new Error("Stored rotation batch was incomplete.");
        for (const record of persisted) {
          const expected = staged.find(item => item.id === record.id);
          const source = batch.records.find(item => item.id === record.id);
          if (!expected || !source || expected.ciphertext !== record.ciphertext || expected.nonce !== record.nonce || expected.sourceUpdatedAt !== record.sourceUpdatedAt || expected.studentId !== record.studentId || expected.sourceKeyVersion !== record.sourceKeyVersion) throw new Error("Stored rotation copy changed.");
          const original = await decryptContactPayload({ key: activeKey, schoolId: batch.schoolId, recordId: source.id, keyVersion: source.keyVersion, ciphertext: source.ciphertext, nonce: source.nonce });
          const stored = await decryptContactPayload({ key: pendingKey, schoolId: batch.schoolId, recordId: record.id, keyVersion: batch.targetKeyVersion, ciphertext: record.ciphertext, nonce: record.nonce });
          if (!contactMigrationMatches(original, stored)) throw new Error("Stored rotation copy failed decryption comparison.");
        }
        const confirmed = await fetch("/api/v1/vault/key-rotation/batch", { method: "POST", headers: headers(true), body: JSON.stringify({ action: "confirm", targetKeyVersion: batch.targetKeyVersion, records: persisted }) });
        const confirmation = await confirmed.json();
        if (!confirmed.ok || confirmation.data?.confirmed !== staged.length) throw new Error(confirmation.message || "Could not confirm stored rotation copies.");
        processed += staged.length;
      }
      await loadStatus();
      toast.success(processed ? `Staged ${processed} encrypted contact record(s). Continue if records remain.` : "All current encrypted contacts are staged.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not continue key rotation."); }
    finally { setBusyAction(null); }
  }

  async function cancelRotation() {
    if (!status?.pending) return;
    if (!confirmCancel) { setConfirmCancel(true); return; }
    setBusyAction("cancel");
    try {
      const response = await fetch("/api/v1/vault/key-rotation/cancel", { method: "POST", headers: headers(true), body: JSON.stringify({ targetKeyVersion: status.pending.version }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not cancel key rotation.");
      setPendingRecovery([]);
      setRecoveryInputs({});
      setConfirmCancel(false);
      await loadStatus();
      toast.success("Pending rotation cancelled. Live encrypted contacts were unchanged.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not cancel key rotation."); }
    finally { setBusyAction(null); }
  }

  async function activateRotation() {
    if (!status?.pending?.readyToActivate) return;
    if (!confirmActivate) { setConfirmActivate(true); return; }
    setBusyAction("activate");
    try {
      const response = await fetch("/api/v1/vault/key-rotation/activate", { method: "POST", headers: headers(true), body: JSON.stringify({ targetKeyVersion: status.pending.version }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not activate the new vault key.");
      setConfirmActivate(false);
      await loadStatus();
      toast.success(`Contact Vault key version ${payload.data.activeKeyVersion} is active.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not activate the new vault key."); }
    finally { setBusyAction(null); }
  }

  const busy = busyAction !== null;
  return (
    <Card className="overflow-hidden border-border/70 shadow-sm">
      <CardHeader className="border-b bg-muted/15">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent dark:text-brand-accent">
              <RefreshCw className="size-4" />
            </span>
            Change school encryption key
          </CardTitle>
          {status ? (
            <Badge variant={status.pending ? "warning" : "success"}>
              {status.pending
                ? `Switching to v${status.pending.version}`
                : `Key v${status.activeKeyVersion} active`}
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          Creates a fresh key in your browser, safely re-locks saved contacts, and switches over only after everything checks out.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-5 sm:p-6">
        {!browserApproved ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            Open this on an approved Principal computer to change the school key. Your current key stays safe and unchanged.
          </p>
        ) : !status ? (
          <Button variant="outline" disabled={busy || !deviceId} onClick={() => void refreshStatus()}>
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Check key status
          </Button>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 rounded-2xl border bg-muted/20 p-3 text-center">
              <div>
                <p className="text-lg font-bold tabular-nums">v{status.activeKeyVersion}</p>
                <p className="text-[11px] text-muted-foreground">Current key</p>
              </div>
              <div className="border-x">
                <p className="text-lg font-bold tabular-nums">{status.totalRecords}</p>
                <p className="text-[11px] text-muted-foreground">Saved contacts</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums">{status.devices.length}</p>
                <p className="text-[11px] text-muted-foreground">Computers</p>
              </div>
            </div>

            {!status.pending ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Only needed during a planned security refresh. Your current key (v{status.activeKeyVersion}) keeps working until the switch finishes.
                </p>
                <Button disabled={busy || status.incompatibleRecords > 0} onClick={() => void startRotation()}>
                  {busyAction === "start" ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Start new key
                </Button>
                {status.incompatibleRecords > 0 ? (
                  <p className="text-sm text-destructive">
                    {status.incompatibleRecords} record(s) are on an older key and need attention before switching.
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">Switching to key v{status.pending.version}</p>
                  <span className="text-xs text-muted-foreground">Old key v{status.activeKeyVersion} is still active</span>
                </div>

                {/* Clear 3-step progress tracker */}
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted/20 p-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">1. Backup codes</p>
                    <p className="mt-0.5 font-semibold tabular-nums">{status.pending.verifiedRecoveryCopies} of 2 verified</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">2. Re-encrypt</p>
                    <p className="mt-0.5 font-semibold tabular-nums">{status.pending.readyRecords} of {status.totalRecords} ready</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">3. Switch key</p>
                    <p className="mt-0.5 font-semibold">{status.pending.readyToActivate ? "Ready to switch" : "Waiting"}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled={busy || pendingRecovery.length > 0} onClick={() => void continueRotation()}>
                    {busyAction === "stage" ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                    Re-encrypt next batch
                  </Button>
                  <Button disabled={busy || !status.pending.readyToActivate} onClick={() => void activateRotation()}>
                    {busyAction === "activate" ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                    {confirmActivate ? "Yes, switch to new key" : "Switch to new key"}
                  </Button>
                  <Button variant={confirmCancel ? "destructive" : "ghost"} disabled={busy} onClick={() => void cancelRotation()}>
                    {confirmCancel ? "Confirm cancel" : "Cancel"}
                  </Button>
                </div>

                {pendingRecovery.length === 0 && status.pending.verifiedRecoveryCopies < 2 ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    The new backup codes are no longer in this browser tab. If you did not save them offline, click Cancel and start again.
                  </p>
                ) : null}
              </div>
            )}

            {pendingRecovery.length > 0 ? (
              <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100">
                <p className="font-bold">
                  {showCodes ? "Step 1: Write down the 2 new backup codes" : "Step 2: Re-enter both codes to confirm"}
                </p>
                <p className="text-xs leading-5 opacity-90">
                  Your old key stays active until both new codes are verified and all saved contacts are re-encrypted.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {pendingRecovery.map((item) => (
                    <div key={item.id} className="rounded-xl border border-amber-200 bg-white p-3 dark:border-amber-500/20 dark:bg-card">
                      <p className="text-xs font-semibold">{item.label}</p>
                      {showCodes ? (
                        <code className="mt-1.5 block break-all rounded bg-muted px-2 py-1.5 font-mono text-xs text-foreground">
                          {item.code}
                        </code>
                      ) : (
                        <Input
                          className="mt-1.5"
                          type="password"
                          autoComplete="off"
                          aria-label={`Re-enter ${item.label}`}
                          value={recoveryInputs[item.id] ?? ""}
                          onChange={(event) => setRecoveryInputs((current) => ({ ...current, [item.id]: event.target.value }))}
                        />
                      )}
                    </div>
                  ))}
                </div>
                {showCodes ? (
                  <Button disabled={busy} onClick={() => setShowCodes(false)}>
                    I saved both codes — continue to verify
                  </Button>
                ) : (
                  <Button disabled={busy || pendingRecovery.some((item) => !(recoveryInputs[item.id] ?? "").trim())} onClick={() => void verifyPendingRecovery()}>
                    {busyAction === "verify" ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                    Verify new backup codes
                  </Button>
                )}
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
