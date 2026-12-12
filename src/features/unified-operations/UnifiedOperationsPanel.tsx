"use client";
import Link from "next/link";
import { ArrowRight, CircleAlert, ClipboardCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect,useState } from "react";
import type { ActionSignal } from "./core";
type Payload={schoolSlug:string;asOf:string;signals:ActionSignal[];financeAllowed:boolean;finance:{receipts:number;collected:number;allocationReview:number;gatewayReview:number;unlinkedPaidOrders:number}|null};
const rupee=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"});
export function UnifiedOperationsPanel({schoolSlug}:{schoolSlug:string}) {
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState<{revision:number;data:Payload|null}|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const response=await fetch("/api/v1/dashboard/unified",{cache:"no-store",signal:controller.signal});
        const payload=await response.json();
        if(!response.ok||!payload.success||payload.data.schoolSlug!==schoolSlug)throw Error("Unavailable");
        if(!controller.signal.aborted)setResult({revision,data:payload.data});
      } catch {if(!controller.signal.aborted)setResult({revision,data:null});}
    }
    void load();return()=>controller.abort();
  },[revision,schoolSlug]);
  const current=result?.revision===revision&&(!result.data||result.data.schoolSlug===schoolSlug)?result:null;
  return <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5" aria-label="Unified operations review">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Priority operations review</h2><p className="text-xs text-muted-foreground">Live review signals from enabled workspaces. No automatic changes or messages.</p></div><Button variant="outline" size="sm" type="button" onClick={()=>setRevision(r=>r+1)}><RefreshCw className="size-4" aria-hidden="true"/> Refresh</Button></header>
    {!current?<p role="status" className="text-sm text-muted-foreground">Loading current signals…</p>:!current.data?<p role="alert" className="text-sm text-muted-foreground">Review data unavailable. Retry or check permissions.</p>:<>
      <p className="text-xs text-muted-foreground">As of {current.data.asOf} (IST). Counts can overlap.</p>
      {current.data.financeAllowed&&(current.data.finance?<div className="grid grid-cols-2 gap-2 rounded-xl border p-3"><div><p className="text-xs text-muted-foreground">Posted receipts today</p><p className="text-xl font-bold tabular-nums">{current.data.finance.receipts}</p></div><div><p className="text-xs text-muted-foreground">Receipt value today (not bank settlement)</p><p className="text-xl font-bold tabular-nums">{rupee.format(current.data.finance.collected)}</p></div></div>:<p className="text-sm text-muted-foreground">Finance evidence unavailable.</p>)}
      {current.data.signals.length===0?<p className="text-sm text-muted-foreground">No accessible review signals returned.</p>:<div className="grid gap-2 sm:grid-cols-2">{current.data.signals.map(s=><Link key={s.key} href={`/${schoolSlug}/${s.route}`} className="group flex items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40"><span className={s.severity==="urgent"?"flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive":"flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"}>{s.severity==="urgent"?<CircleAlert className="size-4" aria-hidden="true"/>:<ClipboardCheck className="size-4" aria-hidden="true"/>}</span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="font-medium text-sm">{s.label}</h3><strong className="text-lg tabular-nums">{s.count??"—"}</strong></div><p className="text-xs text-muted-foreground">{s.count===null?"Evidence unavailable. ":s.severity==="urgent"?"Priority review · ":""}{s.description}</p></div><ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></Link>)}</div>}
    </>}
  </section>;
}
