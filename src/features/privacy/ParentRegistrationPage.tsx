"use client";

import { SignIn, useAuth } from "@clerk/nextjs";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ParentRegistrationPage({ token, schoolName, expiresAt }: { token: string; schoolName: string; expiresAt: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [relationship, setRelationship] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/public/parent-registration/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ relationship: relationship.trim() || undefined }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not submit the request.");
      setSubmitted(true);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not submit the request."); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center bg-muted/30 p-4"><section className="w-full max-w-lg rounded-3xl border bg-background p-7 shadow-xl">
    <p className="text-xs font-bold uppercase tracking-wider text-primary">Parent registration</p><h1 className="mt-2 text-3xl font-black">{schoolName}</h1>
    <p className="mt-3 text-sm leading-6 text-muted-foreground">This invitation contains no student details. Sign in with Google or email, submit your relationship, and wait for school verification.</p>
    <p className="mt-2 text-xs text-muted-foreground">Expires {new Date(expiresAt).toLocaleString("en-IN")}</p>
    {isLoaded && !isSignedIn ? <div className="mt-6"><SignIn routing="hash" fallbackRedirectUrl={`/parent-register/${token}`} /></div> : null}
    {isLoaded && isSignedIn ? (submitted?<div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"><p className="font-bold">Request submitted</p><p className="mt-1 text-sm">The school must approve the parent-student relationship before access is granted.</p></div>:<div className="mt-6 space-y-4"><label className="grid gap-2 text-sm font-semibold">Relationship to student<input value={relationship} onChange={(event)=>setRelationship(event.target.value.slice(0,80))} placeholder="Mother, father, guardian" className="h-12 rounded-xl border bg-background px-3 font-normal"/></label><Button className="w-full" disabled={busy} onClick={()=>void submit()}>{busy?"Submitting...":"Submit for school approval"}</Button></div>) : null}
  </section></main>;
}
