"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {Switch} from "@/components/ui/switch";
export function AdmissionGovernanceSetting({initial}:{initial:{adminFinalApproval:boolean;reviewBeforeApproval:boolean}}){
 const [policy,setPolicy]=useState(initial);
 const [busy,setBusy]=useState(false);
 const router=useRouter();
 async function save(){
  setBusy(true);
  try{
   const res=await fetch("/api/v1/admissions/governance",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(policy)});
   const result=await res.json();
   if(!res.ok||!result.success)throw new Error(result.message||"Unable to save.");
   toast.success("Approval policy saved.");router.refresh();
  }catch(e){toast.error(e instanceof Error?e.message:"Unable to save.");}finally{setBusy(false);}
 }
 return <section className="premium-card space-y-4 rounded-3xl p-5"><div><h2 className="text-lg font-black">Admission approval governance</h2><p className="text-sm text-muted-foreground">Optional school-wide rules for new decisions. Existing approved records are unaffected.</p></div>
 <label className="flex items-center justify-between gap-4 rounded-xl border p-4"><span><strong className="block text-sm">Administrator final approval</strong><span className="text-xs text-muted-foreground">Staff can review, but only school administrators can approve.</span></span><Switch checked={policy.adminFinalApproval} onCheckedChange={v=>setPolicy(p=>({...p,adminFinalApproval:v}))}/></label>
 <label className="flex items-center justify-between gap-4 rounded-xl border p-4"><span><strong className="block text-sm">Review before approval</strong><span className="text-xs text-muted-foreground">Applications must enter Under review before approval.</span></span><Switch checked={policy.reviewBeforeApproval} onCheckedChange={v=>setPolicy(p=>({...p,reviewBeforeApproval:v}))}/></label>
 <p className="text-xs text-muted-foreground">Existing document, eligibility, assessment and seat-capacity checks remain mandatory where configured. These rules do not require two different people.</p><Button disabled={busy} onClick={()=>void save()}>{busy?"Saving…":"Save approval policy"}</Button></section>;
}
