"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {toast} from "sonner";
export function StaffEmailVerification({schoolSlug,email,status}:{schoolSlug:string;email:string;status:string}){
  const router=useRouter();
  const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[code,setCode]=useState("");
  async function submit(action:"SEND"|"VERIFY"){
    setBusy(true);
    try{
      const response=await fetch("/api/v1/profile/login-email",{method:"POST",headers:{"Content-Type":"application/json","x-school-slug":schoolSlug},body:JSON.stringify(action==="SEND"?{action}:{action,code})});
      const result=await response.json();
      if(!response.ok||!result.success)throw new Error(result.message||"Unable to verify email.");
      toast.success(result.message);
      if(action==="SEND")setSent(true);else router.refresh();
    }catch(error){toast.error(error instanceof Error?error.message:"Unable to verify email.");}finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded-2xl border bg-card p-5">
    <h2 className="text-lg font-bold">Registered login email</h2>
    <p className="break-all text-sm">{email||"Not registered"}</p>
    <p className="text-sm text-muted-foreground">{status==="PENDING"?"Verify this address while signed in to activate email OTP.":status==="VERIFIED"?"Email OTP is enabled.":status==="EXISTING"?"Existing email login remains available.":"Ask your school administrator to register your email."}</p>
    {status==="PENDING"&&<><Button disabled={busy} onClick={()=>void submit("SEND")}>{sent?"Resend verification code":"Send verification code"}</Button>{sent&&<form className="flex flex-wrap gap-2" onSubmit={event=>{event.preventDefault();void submit("VERIFY");}}><Input aria-label="Email verification code" inputMode="numeric" autoComplete="one-time-code" className="max-w-48" value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,"").slice(0,6))} placeholder="Six-digit code" required/><Button disabled={busy||code.length!==6} type="submit">Verify email</Button></form>}</>}
  </section>;
}
