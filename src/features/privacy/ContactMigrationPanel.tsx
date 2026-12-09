"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [refreshId,setRefreshId]=useState("");
  async function run(action: "summary" | "copy" | "review" | "refresh") {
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
      if(action==="refresh"){
        const fixtureId=refreshId.trim();
        if(!fixtureId)throw new Error("Enter the reviewed synthetic student ID.");
        const source=await call(path+"?"+new URLSearchParams({refreshId:fixtureId}).toString());
        if(source.studentId!==fixtureId||unlocked.schoolId!==source.schoolId||unlocked.keyVersion!==source.keyVersion)throw new Error("Fixture or vault scope changed.");
        const scope={key,schoolId:source.schoolId,recordId:source.recordId,keyVersion:source.keyVersion};
        const encrypted=await encryptContactPayload({...scope,payload:source.payload});
        if(!contactMigrationMatches(source.payload,await decryptContactPayload({...scope,ciphertext:encrypted.ciphertext,nonce:encrypted.nonce})))throw new Error("Local refresh verification failed.");
        const saved=await call(path,{action:"refresh",studentId:fixtureId,sourceUpdatedAt:source.sourceUpdatedAt,recordUpdatedAt:source.recordUpdatedAt,...encrypted});
        if(saved.id!==source.recordId||saved.keyVersion!==source.keyVersion||!contactMigrationMatches(source.payload,await decryptContactPayload({...scope,ciphertext:saved.ciphertext,nonce:saved.nonce})))throw new Error("Stored copy verification failed; plaintext retained.");
        await call(path,{action:"review",studentId:fixtureId,sourceUpdatedAt:source.sourceUpdatedAt,recordId:saved.id,recordUpdatedAt:saved.updatedAt,keyVersion:saved.keyVersion,outcome:"MATCH"});
        setRefreshId("");setReviewCursor(null);setReviewFinished(false);
        toast.success("Reviewed synthetic copy refreshed. Original contacts retained.");
        return;
      }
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
    <p className="text-sm text-muted-foreground">Principal, recent sign-in and authorized browser required. Batch copying never overwrites existing encrypted copies. An explicitly reviewed synthetic fixture may be refreshed below. This preview does not enable encrypted privacy mode.</p>
    {readiness && <div className="grid gap-2 text-sm"><p>Fixture records still containing plaintext: <strong>{readiness.plaintextRecords}</strong></p><p>Without an encrypted copy: <strong>{readiness.withoutEncryptedCopy}</strong></p><p>Existing encrypted copies (review separately): <strong>{readiness.existingCopyNeedsReview}</strong></p><p>Copies checked in this session: <strong>{verified}</strong></p></div>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void run("summary")}>Check readiness</Button><Button disabled={busy || !readiness || readiness.withoutEncryptedCopy===0} onClick={()=>void run("copy")}>{busy?"Working…":"Copy and verify up to 10 records"}</Button><Button variant="outline" disabled={busy || !readiness || readiness.existingCopyNeedsReview===0 || reviewFinished} onClick={()=>void run("review")}>Review up to 10 existing copies</Button><Button variant="ghost" disabled={busy} onClick={()=>{setReviewCursor(null);setReviewFinished(false);setReviewCounts({MATCH:0,MISMATCH:0,UNREADABLE:0});}}>Restart review</Button></div>
    <div className="space-y-2 rounded-xl border p-3"><label className="block text-sm font-medium">Refresh a failed synthetic review<Input className="mt-1" disabled={busy} value={refreshId} onChange={event=>setRefreshId(event.target.value)} placeholder="Reviewed fixture student ID"/></label><p className="text-xs text-muted-foreground">Requires a current mismatched or unreadable review. Refresh replaces the encrypted copy only; the original contact remains intact.</p><Button variant="outline" disabled={busy||!refreshId.trim()} onClick={()=>void run("refresh")}>Refresh reviewed fixture</Button></div>
    <p className="text-sm">Browser review results: {reviewCounts.MATCH} matching · {reviewCounts.MISMATCH} mismatched · {reviewCounts.UNREADABLE} unreadable. {reviewFinished ? "End of review list." : ""}</p>
    <p className="text-xs text-muted-foreground">Keep recovery materials offline. Only explicitly allowlisted synthetic student fixtures are eligible for this preview.</p>
  </CardContent></Card>;
}
