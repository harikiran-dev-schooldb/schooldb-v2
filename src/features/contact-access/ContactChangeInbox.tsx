"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, FilePenLine, KeyRound, LockKeyhole, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchool } from "@/contexts/school-context";
import { decryptContactPayload, encryptContactPayload, unwrapVaultKeyForDevice } from "@/features/privacy/vault-crypto";
import { loadDeviceKeyPair } from "@/features/privacy/vault-device-store";
import type { ContactVaultPayload } from "@/features/privacy/vault-contract";
import { contactChangeReviewActive, contactChangeReviewDeadline, decryptContactChange, type ContactChangeBinding } from "./change-crypto";

type Pending = {
  id: string; studentId: string; field: keyof ContactVaultPayload; operation: ContactChangeBinding["operation"]; reason: string; expectedRecordUpdatedAt: string;
  envelopes: Array<{ deviceId: string; wrappedKey: string; ciphertext: string; nonce: string; bindingDigest: string }>;
  student: { encryptedData: Array<{ id: string; ciphertext: string; nonce: string; keyVersion: number; updatedAt: string }> };
};
type Review = { item: Pending; payload: ContactVaultPayload; proposal: string | null; clearAt: number };

export function ContactChangeInbox() {
  const { school } = useSchool();
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [deviceKey, setDeviceKey] = useState<CryptoKey | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [items, setItems] = useState<Pending[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lock = useCallback(() => { setVaultKey(null); setDeviceKey(null); setDeviceId(null); setItems([]); setReview(null); setDecisionReason(""); if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => { const hide=()=>{if(document.hidden)lock();}; window.addEventListener("pagehide",lock);document.addEventListener("visibilitychange",hide);return()=>{window.removeEventListener("pagehide",lock);document.removeEventListener("visibilitychange",hide);};},[lock]);
  async function load(id: string) {
    const response=await fetch("/api/v1/contact-changes",{cache:"no-store",headers:{"x-school-slug":school.slug,"x-vault-device-id":id}});const body=await response.json();if(!response.ok)throw new Error(body.message||"Could not load contact changes.");return body.data as Pending[];
  }
  async function unlock() {
    setBusy(true);try{const id=localStorage.getItem(`schooldb-vault-device:${school.slug}`);if(!id)throw new Error("Register this Principal browser as a Vault device first.");const keys=await loadDeviceKeyPair(id);if(!keys)throw new Error("Vault device key is unavailable.");const response=await fetch("/api/v1/vault/unlock",{cache:"no-store",headers:{"x-school-slug":school.slug,"x-vault-device-id":id}});const body=await response.json();if(!response.ok)throw new Error(body.message||"Vault unlock failed.");const key=await unwrapVaultKeyForDevice(body.data.wrappedKey,keys.privateKey);setVaultKey(key);setDeviceKey(keys.privateKey);setDeviceId(id);setItems(await load(id));}catch(error){toast.error(error instanceof Error?error.message:"Vault unlock failed.");}finally{setBusy(false);}
  }
  async function openReview(item: Pending) {
    if(!vaultKey||!deviceKey||!deviceId)return;setBusy(true);try{const encrypted=item.student.encryptedData[0];const envelope=item.envelopes[0];if(!encrypted||!envelope||envelope.deviceId!==deviceId)throw new Error("Encrypted change envelope is unavailable.");if(encrypted.updatedAt!==item.expectedRecordUpdatedAt)throw new Error("The contact record changed after this request. Reject it and ask staff to submit again.");const binding:ContactChangeBinding={requestId:item.id,schoolId:school.id,studentId:item.studentId,field:item.field,operation:item.operation,expectedRecordUpdatedAt:item.expectedRecordUpdatedAt,deviceId};const [proposal,payload]=await Promise.all([decryptContactChange({privateKey:deviceKey,binding,...envelope}),decryptContactPayload({key:vaultKey,schoolId:school.id,recordId:encrypted.id,keyVersion:encrypted.keyVersion,ciphertext:encrypted.ciphertext,nonce:encrypted.nonce})]);setReview({item,payload,proposal,clearAt:contactChangeReviewDeadline()});if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setReview(null),30_000);}catch(error){toast.error(error instanceof Error?error.message:"Could not review encrypted change.");}finally{setBusy(false);}
  }
  async function decide(approved: boolean) {
    if(!review||!deviceId||!vaultKey||decisionReason.trim().length<10)return;setBusy(true);try{let input:Record<string,unknown>={requestId:review.item.id,decisionReason:decisionReason.trim()};if(approved){if(!contactChangeReviewActive(review.clearAt))throw new Error("The review window expired. Decrypt the proposal again.");const encrypted=review.item.student.encryptedData[0];const payload={...review.payload};if(review.proposal===null)delete payload[review.item.field];else payload[review.item.field]=review.proposal;const saved=await encryptContactPayload({key:vaultKey,schoolId:school.id,recordId:encrypted.id,keyVersion:encrypted.keyVersion,payload});input={...input,encrypted:{...saved,expectedUpdatedAt:encrypted.updatedAt}};}const response=await fetch("/api/v1/contact-changes",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","x-school-slug":school.slug,"x-vault-device-id":deviceId},body:JSON.stringify({action:approved?"approve":"reject",input})});const body=await response.json();if(!response.ok)throw new Error(body.message||"Contact change decision failed.");setItems(current=>current.filter(item=>item.id!==review.item.id));setReview(null);setDecisionReason("");toast.success(approved?"Encrypted contact change applied.":"Contact change request rejected.");}catch(error){toast.error(error instanceof Error?error.message:"Contact change decision failed.");}finally{setBusy(false);}
  }
  return <Card className="border-border/70 shadow-sm"><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><FilePenLine className="size-5 text-primary"/>Contact modification requests</CardTitle><CardDescription>Maker-checker changes are encrypted to Principal devices and applied only after revision-safe review.</CardDescription></div>{vaultKey?<Button size="sm" variant="outline" onClick={lock}><LockKeyhole className="size-4"/>Lock</Button>:null}</div></CardHeader><CardContent className="space-y-3">{!vaultKey?<Button disabled={busy} onClick={()=>void unlock()}><KeyRound className="size-4"/>Unlock change inbox</Button>:items.length?items.map(item=><div key={item.id} className="rounded-xl border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{item.operation.toLowerCase()} {String(item.field).replaceAll(/([A-Z])/g," $1").toLowerCase()}</p><p className="mt-1 text-xs text-muted-foreground">{item.reason}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={()=>void openReview(item)}>Decrypt for review</Button></div>{review?.item.id===item.id?<div className="mt-3 space-y-2 rounded-lg bg-muted/40 p-3"><p className="text-xs">Current: <span className="font-mono">{review.payload[item.field]||"Not set"}</span></p><p className="text-xs">Proposed: <span className="font-mono">{review.proposal??"Remove field"}</span></p><textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-xs" maxLength={1000} placeholder="Mandatory decision reason" value={decisionReason} onChange={event=>setDecisionReason(event.target.value)}/><div className="flex gap-2"><Button size="sm" disabled={busy||decisionReason.trim().length<10} onClick={()=>void decide(true)}><Check className="size-4"/>Approve and apply</Button><Button size="sm" variant="destructive" disabled={busy||decisionReason.trim().length<10} onClick={()=>void decide(false)}><X className="size-4"/>Reject</Button></div><p className="text-[11px] text-muted-foreground">Values conceal automatically within 30 seconds. This cannot erase information someone already copied or photographed.</p></div>:null}</div>):<p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">No pending contact modification requests.</p>}</CardContent></Card>;
}
