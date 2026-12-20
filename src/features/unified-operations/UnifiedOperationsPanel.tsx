"use client";
import Link from "next/link";
import { ArrowRight, CircleAlert, ClipboardCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect,useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { useSchool } from "@/contexts/school-context";
import type { ActionSignal, summarizeReviewChecks } from "./core";
type Payload={schoolSlug:string;asOf:string;signals:ActionSignal[];reviewSummary?:ReturnType<typeof summarizeReviewChecks>;financeAllowed:boolean;finance:{receipts:number;collected:number;allocationReview:number;gatewayReview:number;unlinkedPaidOrders:number}|null};
const rupee=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"});
export function UnifiedOperationsPanel({schoolSlug}:{schoolSlug:string}) {
  const [revision,setRevision]=useState(0);
  const {membership}=useSchool();
  const preferenceKey=`schooldb:priority-filter:${encodeURIComponent(schoolSlug)}:${encodeURIComponent(membership.id)}`;
  const [filter,setFilter]=useState<"all"|"urgent">("all");
  const [selectedKey,setSelectedKey]=useState<string|null>(null);
  function changeFilter(value:"all"|"urgent"){setFilter(value);try{localStorage.setItem(preferenceKey,value);}catch{/* optional preference */}}
  useEffect(()=>{const timer=window.setTimeout(()=>{try{setFilter(localStorage.getItem(preferenceKey)==="urgent"?"urgent":"all");}catch{setFilter("all");}},0);return()=>window.clearTimeout(timer);},[preferenceKey]);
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
  const signals=current?.data?.signals??[];
  const visible=filter==="urgent"?signals.filter(s=>s.severity==="urgent"):signals;
  const selected=signals.find(s=>s.key===selectedKey);
  return <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5" aria-label="Unified operations review">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold">Priority operations review</h2><p className="text-xs text-muted-foreground">Live review signals from enabled workspaces. No automatic changes or messages.</p></div><Button variant="ghost" size="sm" type="button" className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground" onClick={()=>{setSelectedKey(null);setRevision(r=>r+1);}}><RefreshCw className="size-3.5" aria-hidden="true"/> Reload signals</Button></header>
    {!current?<p role="status" className="text-sm text-muted-foreground">Loading current signals…</p>:!current.data?<p role="alert" className="text-sm text-muted-foreground">Review data unavailable. Retry or check permissions.</p>:<>
      <p className="text-xs text-muted-foreground">As of {current.data.asOf} (IST). Counts can overlap. Summary counts checks, not individual students.</p>
      {current.data.reviewSummary&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Evidence review coverage">{[["Checks clear",current.data.reviewSummary.clear],["Need review",current.data.reviewSummary.attention],["Priority checks",current.data.reviewSummary.urgent],["Unavailable",current.data.reviewSummary.unavailable]].map(([label,value])=><div key={label} className="rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold tabular-nums">{value}</p></div>)}</div>}
      {current.data.financeAllowed&&(current.data.finance?<div className="grid grid-cols-2 gap-2 rounded-xl border p-3"><div><p className="text-xs text-muted-foreground">Posted receipts today</p><p className="text-xl font-bold tabular-nums">{current.data.finance.receipts}</p></div><div><p className="text-xs text-muted-foreground">Receipt value today (not bank settlement)</p><p className="text-xl font-bold tabular-nums">{rupee.format(current.data.finance.collected)}</p></div></div>:<p className="text-sm text-muted-foreground">Finance evidence unavailable.</p>)}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Review priority"><Button size="sm" variant={filter==="all"?"secondary":"outline"} aria-pressed={filter==="all"} onClick={()=>changeFilter("all")}>All signals ({signals.length})</Button><Button size="sm" variant={filter==="urgent"?"secondary":"outline"} aria-pressed={filter==="urgent"} onClick={()=>changeFilter("urgent")}>Priority only ({signals.filter(s=>s.severity==="urgent").length})</Button></div>
      {visible.length===0?<p className="text-sm text-muted-foreground">No accessible review signals in this view.</p>:<div className="grid gap-2 sm:grid-cols-2">{visible.map(s=><button type="button" key={s.key} aria-haspopup="dialog" onClick={()=>setSelectedKey(s.key)} className="group flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted/40"><span className={s.severity==="urgent"?"flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive":"flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"}>{s.severity==="urgent"?<CircleAlert className="size-4" aria-hidden="true"/>:<ClipboardCheck className="size-4" aria-hidden="true"/>}</span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="font-medium text-sm">{s.label}</h3><strong className="text-lg tabular-nums">{s.count??"—"}</strong></div><p className="text-xs text-muted-foreground">{s.count===null?"Evidence unavailable. ":s.severity==="urgent"?"Priority review · ":""}{s.description}</p></div><ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></button>)}</div>}
    </>}
    <Sheet open={Boolean(selected)} onOpenChange={open=>{if(!open)setSelectedKey(null);}}><SheetContent className="overflow-y-auto"><SheetHeader><SheetTitle>{selected?.label??"Review details"}</SheetTitle><SheetDescription>Current school · read-only evidence</SheetDescription></SheetHeader>{selected&&<><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{selected.count===null?"Evidence unavailable":selected.severity==="urgent"?"Priority review":"Review signal"}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{selected.count??"—"}</p><p className="mt-2 text-sm">{selected.description}</p></div><SheetFooter><Button asChild><Link href={`/${schoolSlug}/${selected.route}`} onClick={()=>setSelectedKey(null)}>Open workspace <ArrowRight className="size-4"/></Link></Button></SheetFooter></>}</SheetContent></Sheet>
  </section>;
}
