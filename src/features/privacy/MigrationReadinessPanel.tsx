"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MigrationCounts, MigrationModule } from "./migration-readiness-core";

type Report={rows:MigrationModule[];coverage:MigrationCounts & {percent:number|null};gates:{vaultActive:boolean;verifiedRecoveries:number;approvedDevices:number;rotationPending:boolean;emailFallbackReady:boolean};blockers:string[];cutoverReady:false};
export function MigrationReadinessPanel({schoolSlug,canRecordReview}:{schoolSlug:string;canRecordReview:boolean}){
  const [data,setData]=useState<Report|null>(null);
  const [busy,setBusy]=useState(false);
  const [acknowledged,setAcknowledged]=useState(false);
  const [receipt,setReceipt]=useState<string|null>(null);
  async function recordReview(){
    setBusy(true);setReceipt(null);
    try{
      const response=await fetch("/api/v1/privacy-policy/migration-readiness",{method:"POST",headers:{"x-school-slug":schoolSlug,"Content-Type":"application/json"},body:JSON.stringify({action:"REVIEW_ONLY",acknowledgeNoDeletion:true}),cache:"no-store"});
      const body=await response.json();
      if(!response.ok)throw new Error(body.message||"Review could not be recorded.");
      setData(body.data.report);setReceipt(body.data.receiptId);setAcknowledged(false);toast.success("Preflight review recorded. Cutover remains locked.");
    }catch(error){toast.error(error instanceof Error?error.message:"Review failed.");}finally{setBusy(false);}
  }
  async function refresh(){
    setBusy(true);setData(null);setReceipt(null);setAcknowledged(false);
    try{
      const response=await fetch("/api/v1/privacy-policy/migration-readiness",{headers:{"x-school-slug":schoolSlug},cache:"no-store"});
      const body=await response.json();
      if(!response.ok)throw new Error(body.message||"Readiness scan failed.");
      setData(body.data);
    }catch(error){toast.error(error instanceof Error?error.message:"Readiness scan failed.");}finally{setBusy(false);}
  }
  return <Card className="xl:col-span-2"><CardHeader><CardTitle>Verified migration readiness</CardTitle><CardDescription>Counts current source revisions and browser-reported encrypted-copy reviews across tracked school contact tables. No contact values or keys are shown.</CardDescription></CardHeader><CardContent className="space-y-4">
    <Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?"Scanning…":"Refresh migration readiness"}</Button>
    {data&&<>
      <div className="rounded-2xl border p-4"><p className="text-2xl font-bold tabular-nums">{data.coverage.matched} / {data.coverage.total}</p><p className="text-sm text-muted-foreground">Current matching reviews · {data.coverage.percent===null?"No tracked plaintext rows":data.coverage.percent+"%"}</p><progress className="mt-3 h-2 w-full" max={Math.max(1,data.coverage.total)} value={data.coverage.matched}/></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{["Module","Total","Missing","Stale","Unverified","Failed","Matched"].map(x=><th className="p-2" key={x}>{x}</th>)}</tr></thead><tbody>{data.rows.map(row=><tr key={row.table} className="border-b"><td className="p-2 font-medium">{row.label}</td>{[row.total,row.missing,row.stale,row.unverified,row.failed,row.matched].map((value,i)=><td className="p-2 tabular-nums" key={i}>{value}</td>)}</tr>)}</tbody></table></div>
      <div className="rounded-2xl border p-4 text-sm"><p className="font-semibold">Cutover locked</p><p className="mt-1">Recovery arrangements: {data.gates.verifiedRecoveries}/2 · Authorized Principal devices: {data.gates.approvedDevices}</p><ul className="mt-2 list-disc space-y-1 pl-5">{data.blockers.map(blocker=><li key={blocker}>{blocker}</li>)}</ul></div>
      {canRecordReview&&<div className="space-y-2 rounded-2xl border p-4"><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={acknowledged} disabled={busy} onChange={e=>setAcknowledged(e.target.checked)}/>I acknowledge that this is a review only, not permission to delete contact data or switch privacy modes.</label><Button variant="outline" disabled={busy||!acknowledged} onClick={()=>void recordReview()}>Record Principal preflight review</Button>{receipt&&<p className="text-sm text-muted-foreground">Review receipt: {receipt}</p>}</div>}
      <p className="text-xs text-muted-foreground">A matching review is a browser assertion tied to stored revisions, not independent proof of decryptability. Shared login identities, backups, free text and provider retention are excluded. No plaintext is removed.</p>
    </>}
  </CardContent></Card>;
}
