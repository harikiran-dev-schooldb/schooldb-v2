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
  reviewRecords: Array<{ studentId: string; sourceUpdatedAt: string; payload: ContactVaultPayload; encrypted: { id: string; ciphertext: string; nonce: string; keyVersion: number; updatedAt: string } }>;
  nextReviewCursor: string | null;
};

export function ContactMigrationPanel({ schoolSlug }: { schoolSlug: string }) {
  const [busy, setBusy] = useState(false);
  const [readiness, setReadiness] = useState<Pick<Batch, "plaintextRecords" | "withoutEncryptedCopy" | "existingCopyNeedsReview"> | null>(null);
  const [verified, setVerified] = useState(0);
  const [reviewCursor, setReviewCursor] = useState<string | null>(null);
  const [reviewFinished, setReviewFinished] = useState(false);
  const [reviewCounts, setReviewCounts] = useState({ MATCH: 0, MISMATCH: 0, UNREADABLE: 0 });
  async function run(action: "summary" | "copy" | "review") {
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
      if (action === "summary") { summary(await call(path)); return; }
      const keys = await loadDeviceKeyPair(deviceId);
      if (!keys) throw new Error("Device private key unavailable.");
      const unlocked = await call("/api/v1/vault/unlock");
      const key = await unwrapVaultKeyForDevice(unlocked.wrappedKey, keys.privateKey);
      const batch: Batch = await call(path + (action === "copy" ? "?batch=1" : "?batch=review" + (reviewCursor ? "&after=" + encodeURIComponent(reviewCursor) : "")));
      if (unlocked.schoolId !== batch.schoolId || unlocked.keyVersion !== batch.keyVersion) throw new Error("Vault scope or key changed.");
      summary(batch);
      if (action === "review") {
        for (const source of batch.reviewRecords) {
          const record = source.encrypted;
          let outcome: "MATCH" | "MISMATCH" | "UNREADABLE" = "UNREADABLE";
          if (record.keyVersion === batch.keyVersion) {
            try {
              const restored = await decryptContactPayload({ key, schoolId: batch.schoolId, recordId: record.id, keyVersion: record.keyVersion, ciphertext: record.ciphertext, nonce: record.nonce });
              outcome = contactMigrationMatches(source.payload, restored) ? "MATCH" : "MISMATCH";
            } catch { /* A corrupt or incompatible copy must never be treated as verified. */ }
          }
          await call(path, { action: "review", studentId: source.studentId, sourceUpdatedAt: source.sourceUpdatedAt, recordId: record.id, recordUpdatedAt: record.updatedAt, keyVersion: record.keyVersion, outcome });
          setReviewCounts(current => ({ ...current, [outcome]: current[outcome] + 1 }));
        }
        setReviewCursor(batch.nextReviewCursor);
        setReviewFinished(batch.nextReviewCursor === null);
        toast.success("Review page recorded. No original contacts were removed.");
        return;
      }
      for (const source of batch.records) {
        const scope = { key, schoolId: batch.schoolId, recordId: source.recordId, keyVersion: batch.keyVersion };
        const encrypted = await encryptContactPayload({ ...scope, payload: source.payload });
        const local = await decryptContactPayload({ ...scope, ciphertext: encrypted.ciphertext, nonce: encrypted.nonce });
        if (!contactMigrationMatches(source.payload, local)) throw new Error("Local copy verification failed.");
        const saved = await call(path, { studentId: source.studentId, sourceUpdatedAt: source.sourceUpdatedAt, ...encrypted });
        if (saved.id !== source.recordId || saved.keyVersion !== batch.keyVersion) throw new Error("Stored copy identity mismatch.");
        const restored = await decryptContactPayload({ ...scope, ciphertext: saved.ciphertext, nonce: saved.nonce });
        if (!contactMigrationMatches(source.payload, restored)) throw new Error("Stored copy verification failed. Plaintext was retained.");
        await call(path, { action: "review", studentId: source.studentId, sourceUpdatedAt: source.sourceUpdatedAt, recordId: saved.id, recordUpdatedAt: saved.updatedAt, keyVersion: saved.keyVersion, outcome: "MATCH" });
        setVerified(count => count + 1);
      }
      summary(await call(path));
      setReviewCursor(null);
      setReviewFinished(false);
      setReviewCounts({ MATCH: 0, MISMATCH: 0, UNREADABLE: 0 });
      toast.success("Batch completed. Original contacts were retained.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Contact migration failed."); }
    finally { setBusy(false); }
  }
  return <Card><CardHeader><CardTitle>Contact migration preview</CardTitle><CardDescription>Staging only · copy and verify, never remove originals.</CardDescription></CardHeader><CardContent className="space-y-3">
    <p className="text-sm text-muted-foreground">Principal, recent sign-in and authorized browser required. Existing encrypted copies are never overwritten. This preview does not enable encrypted privacy mode.</p>
    {readiness && <div className="grid gap-2 text-sm"><p>Fixture records still containing plaintext: <strong>{readiness.plaintextRecords}</strong></p><p>Without an encrypted copy: <strong>{readiness.withoutEncryptedCopy}</strong></p><p>Existing encrypted copies (review separately): <strong>{readiness.existingCopyNeedsReview}</strong></p><p>Copies checked in this session: <strong>{verified}</strong></p></div>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void run("summary")}>Check readiness</Button><Button disabled={busy || !readiness || readiness.withoutEncryptedCopy===0} onClick={()=>void run("copy")}>{busy?"Working…":"Copy and verify up to 10 records"}</Button><Button variant="outline" disabled={busy || !readiness || readiness.existingCopyNeedsReview===0 || reviewFinished} onClick={()=>void run("review")}>Review up to 10 existing copies</Button><Button variant="ghost" disabled={busy} onClick={()=>{setReviewCursor(null);setReviewFinished(false);setReviewCounts({MATCH:0,MISMATCH:0,UNREADABLE:0});}}>Restart review</Button></div>
    <p className="text-sm">Browser review results: {reviewCounts.MATCH} matching · {reviewCounts.MISMATCH} mismatched · {reviewCounts.UNREADABLE} unreadable. {reviewFinished ? "End of review list." : ""}</p>
    <p className="text-xs text-muted-foreground">Keep recovery materials offline. Only explicitly allowlisted synthetic student fixtures are eligible for this preview.</p>
  </CardContent></Card>;
}
