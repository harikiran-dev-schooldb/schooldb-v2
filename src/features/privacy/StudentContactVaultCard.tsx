"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, LockKeyhole, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSchool } from "@/contexts/school-context";
import { decryptContactPayload, encryptContactPayload, unwrapVaultKeyForDevice } from "./vault-crypto";
import { loadDeviceKeyPair } from "./vault-device-store";
import type { ContactVaultPayload } from "./vault-contract";
import { canOwnSchoolVault } from "./privacy-policy-core";

const fields: Array<[keyof ContactVaultPayload, string]> = [["phone","Student phone"],["fatherPhone","Father's phone"],["motherPhone","Mother's phone"],["guardianPhone","Guardian phone"],["email","Student email"],["alternatePhone","Alternate phone"],["fatherEmail","Father email"],["motherEmail","Mother email"],["address","Residential address"],["city","City"],["district","District"],["state","State"],["pincode","Postal code"],["country","Country"],["doctorPhone","Doctor phone"]];

export function StudentContactVaultCard({ studentId }: { studentId: string }) {
  const { school, membership } = useSchool();
  if (!canOwnSchoolVault(membership)) {
    return <Card className="overflow-hidden rounded-2xl border shadow-sm"><CardHeader className="bg-muted/20"><CardTitle className="flex items-center gap-2"><LockKeyhole className="size-5" />Contact Vault · Principal-only access</CardTitle><CardDescription>Encrypted contact details can only be unlocked by the designated Principal on an authorized browser. Your assigned student and attendance access remains available.</CardDescription></CardHeader></Card>;
  }
  return <ScopedContactVault key={`${school.id}:${membership.id}:${studentId}`} studentId={studentId} />;
}

function ScopedContactVault({ studentId }: { studentId: string }) {
  const { school } = useSchool();
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [record, setRecord] = useState<{ id: string; keyVersion: number; updatedAt: string | null } | null>(null);
  const [payload, setPayload] = useState<ContactVaultPayload>({});
  const [busy, setBusy] = useState(false);
  const lockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockGeneration = useRef(0);
  const lock = useCallback(() => {
    unlockGeneration.current += 1;
    setKey(null);
    setPayload({});
    setRecord(null);
    if (lockTimer.current) clearTimeout(lockTimer.current);
    lockTimer.current = null;
  }, []);
  useEffect(() => {
    const onVisibility = () => { if (document.visibilityState !== "visible") lock(); };
    window.addEventListener("pagehide", lock);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unlockGeneration.current += 1;
      if (lockTimer.current) clearTimeout(lockTimer.current);
      window.removeEventListener("pagehide", lock);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lock]);
  async function unlock() {
    const generation = ++unlockGeneration.current;
    setBusy(true);
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${school.slug}`);
      if (!deviceId) throw new Error("This browser has not been registered as a vault device.");
      const deviceKeys = await loadDeviceKeyPair(deviceId);
      if (!deviceKeys) throw new Error("The device private key is unavailable. It may have been cleared from this browser.");
      const headers = { "x-school-slug": school.slug, "x-vault-device-id": deviceId };
      const unlockResponse = await fetch("/api/v1/vault/unlock", { headers, cache: "no-store" });
      const unlockResult = await unlockResponse.json();
      if (!unlockResponse.ok) throw new Error(unlockResult.message || "Vault unlock failed.");
      const vaultKey = await unwrapVaultKeyForDevice(unlockResult.data.wrappedKey, deviceKeys.privateKey);
      const contactResponse = await fetch(`/api/v1/vault/students/${studentId}/contact`, { headers, cache: "no-store" });
      const contactResult = await contactResponse.json();
      if (!contactResponse.ok) throw new Error(contactResult.message || "Encrypted contact record is unavailable.");
      const encrypted = contactResult.data;
      if (unlockResult.data.schoolId !== school.id || encrypted.keyVersion !== unlockResult.data.keyVersion) throw new Error("Vault scope or key changed. Unlock again.");
      const decrypted = encrypted.ciphertext ? await decryptContactPayload({ key: vaultKey, schoolId: school.id, recordId: encrypted.id, keyVersion: encrypted.keyVersion, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce }) : {};
      if (generation !== unlockGeneration.current || document.visibilityState !== "visible") return;
      setPayload(decrypted);
      setRecord({ id: encrypted.id, keyVersion: encrypted.keyVersion, updatedAt: encrypted.updatedAt });
      setKey(vaultKey);
      lockTimer.current = setTimeout(lock, 5 * 60 * 1000);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Vault unlock failed."); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!key || !record || busy || document.visibilityState !== "visible") return;
    const generation = unlockGeneration.current;
    setBusy(true);
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${school.slug}`);
      if (!deviceId) throw new Error("Vault device session expired.");
      const encrypted = await encryptContactPayload({ key, schoolId: school.id, recordId: record.id, keyVersion: record.keyVersion, payload });
      if (generation !== unlockGeneration.current || document.visibilityState !== "visible") return;
      const response = await fetch(`/api/v1/vault/students/${studentId}/contact`, { method: "PUT", headers: { "Content-Type": "application/json", "x-school-slug": school.slug, "x-vault-device-id": deviceId }, body: JSON.stringify({ ...encrypted, expectedUpdatedAt: record.updatedAt }) });
      const result = await response.json();
      if (generation !== unlockGeneration.current || document.visibilityState !== "visible") return;
      if (!response.ok) throw new Error(result.message || "Could not save encrypted contact information.");
      setRecord(current => current?.id === record.id ? { ...current, updatedAt: result.data.updatedAt } : current);
      toast.success("Encrypted contact information saved.");
    } catch (error) { if (generation === unlockGeneration.current && document.visibilityState === "visible") toast.error(error instanceof Error ? error.message : "Could not save encrypted contact information."); }
    finally { setBusy(false); }
  }
  return <Card className="overflow-hidden rounded-2xl border shadow-sm"><CardHeader className="border-b bg-muted/20"><CardTitle className="flex items-center gap-2"><KeyRound className="size-5"/>Contact Vault</CardTitle><CardDescription>Encrypted copies are decrypted only in this authorized browser. Standard contact fields are separate and are not removed by saving here. The Vault locks after five minutes or when this tab is hidden.</CardDescription></CardHeader><CardContent className="p-5 sm:p-6">
    {!key?<Button disabled={busy} onClick={()=>void unlock()}><KeyRound className="size-4"/>Unlock Contact Vault</Button>:<div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2">{fields.map(([field,label])=><label key={field} className="grid gap-1.5 text-sm font-semibold">{label}<Input value={payload[field]??""} onChange={(event)=>setPayload(current=>({...current,[field]:event.target.value.slice(0,500)}))}/></label>)}</div><div className="flex gap-2"><Button disabled={busy} onClick={()=>void save()}><Save className="size-4"/>Save encrypted contacts</Button><Button variant="outline" onClick={lock}><LockKeyhole className="size-4"/>Lock</Button></div></div>}
  </CardContent></Card>;
}
