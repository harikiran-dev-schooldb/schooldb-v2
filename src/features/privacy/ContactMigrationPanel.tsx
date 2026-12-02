"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { contactMigrationMatches } from "./contact-migration-core";
import { decryptContactPayload, encryptContactPayload, unwrapVaultKeyForDevice } from "./vault-crypto";
import { loadDeviceKeyPair } from "./vault-device-store";
import type { ContactVaultPayload } from "./vault-contract";

type Batch = {
  schoolId: string; keyVersion: number; plaintextRecords: number;
  withoutEncryptedCopy: number; existingCopyNeedsReview: number;
  records: Array<{ studentId: string; recordId: string; sourceUpdatedAt: string; payload: ContactVaultPayload }>;
};

export function ContactMigrationPanel({ schoolSlug }: { schoolSlug: string }) {
  const [busy, setBusy] = useState(false);
  const [readiness, setReadiness] = useState<Pick<Batch, "plaintextRecords" | "withoutEncryptedCopy" | "existingCopyNeedsReview"> | null>(null);
  const [verified, setVerified] = useState(0);
  async function run(copy: boolean) {
    setBusy(true);
    try {
      const deviceId = localStorage.getItem(`schooldb-vault-device:${schoolSlug}`);
      if (!deviceId) throw new Error("Register this browser as a vault device first.");
      const headers = { "x-school-slug": schoolSlug, "x-vault-device-id": deviceId };
      async function call(path: string, body?: unknown) {
        const response = await fetch(path, { headers: { ...headers, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, cache: "no-store", ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Contact migration request failed.");
        return result.data;
      }
      const path = "/api/v1/vault/contact-migration";
      const summary = (data: Batch) => setReadiness({ plaintextRecords: data.plaintextRecords, withoutEncryptedCopy: data.withoutEncryptedCopy, existingCopyNeedsReview: data.existingCopyNeedsReview });
      if (!copy) { summary(await call(path)); return; }
      const keys = await loadDeviceKeyPair(deviceId);
      if (!keys) throw new Error("Device private key unavailable.");
      const unlocked = await call("/api/v1/vault/unlock");
      const key = await unwrapVaultKeyForDevice(unlocked.wrappedKey, keys.privateKey);
      const batch: Batch = await call(path + "?batch=1");
      if (unlocked.schoolId !== batch.schoolId || unlocked.keyVersion !== batch.keyVersion) throw new Error("Vault scope or key changed.");
      summary(batch);
      for (const source of batch.records) {
        const scope = { key, schoolId: batch.schoolId, recordId: source.recordId, keyVersion: batch.keyVersion };
        const encrypted = await encryptContactPayload({ ...scope, payload: source.payload });
        const local = await decryptContactPayload({ ...scope, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce });
        if (!contactMigrationMatches(source.payload, local)) throw new Error("Local copy verification failed.");
        const saved = await call(path, { studentId: source.studentId, sourceUpdatedAt: source.sourceUpdatedAt, ...encrypted });
        if (saved.id !== source.recordId || saved.keyVersion !== batch.keyVersion) throw new Error("Stored copy identity mismatch.");
        const restored = await decryptContactPayload({ ...scope, ciphertext: saved.ciphertext, nonce: saved.nonce });
        if (!contactMigrationMatches(source.payload, restored)) throw new Error("Stored copy verification failed. Plaintext was retained.");
        setVerified(count => count + 1);
      }
      summary(await call(path));
      toast.success("Batch completed. Original contacts were retained.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Contact migration failed."); }
    finally { setBusy(false); }
  }
  return <Card><CardHeader><CardTitle>Contact migration preview</CardTitle><CardDescription>Staging only · copy and verify, never remove originals.</CardDescription></CardHeader><CardContent className="space-y-3">
    <p className="text-sm text-muted-foreground">Principal, recent sign-in and authorized browser required. Existing encrypted copies are never overwritten. This preview does not enable encrypted privacy mode.</p>
    {readiness && <div className="grid gap-2 text-sm"><p>Fixture records still containing plaintext: <strong>{readiness.plaintextRecords}</strong></p><p>Without an encrypted copy: <strong>{readiness.withoutEncryptedCopy}</strong></p><p>Existing copies needing separate review: <strong>{readiness.existingCopyNeedsReview}</strong></p><p>Copies checked in this session: <strong>{verified}</strong></p></div>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void run(false)}>Check readiness</Button><Button disabled={busy || !readiness || readiness.withoutEncryptedCopy===0} onClick={()=>void run(true)}>{busy?"Working…":"Copy and verify up to 10 records"}</Button></div>
    <p className="text-xs text-muted-foreground">Keep recovery materials offline. Only explicitly allowlisted synthetic student fixtures are eligible for this preview.</p>
  </CardContent></Card>;
}
