"use client";
import { useSignIn, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRef, useState } from "react";
import { isSelfServiceRole } from "@/lib/access-control";

export function GoogleLoginComplete({ schoolSlug, status }: { schoolSlug: string; status: string }) {
  const { signIn, fetchStatus } = useSignIn();
  const { isLoaded, isSignedIn } = useUser();
  const started = useRef(false);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  async function complete() {
    if (started.current || !isLoaded || fetchStatus === "fetching") return;
    started.current = true;
    setWorking(true);
    try {
      const res = await fetch("/api/v1/public/auth/google/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schoolSlug }), cache: "no-store" });
      const data = await res.json() as { token?: string; role?: string };
      if (!res.ok || !data.token) throw new Error("Google session expired.");
      const result = await signIn.ticket({ ticket: data.token });
      if (result.error || signIn.status !== "complete") throw new Error("Clerk sign-in failed.");
      const destination = "/" + schoolSlug + (data.role && isSelfServiceRole(data.role) ? "/my" : "");
      const final = await signIn.finalize({ navigate: ({ decorateUrl }) => window.location.replace(decorateUrl(destination)) });
      if (final.error) throw new Error("Sign-in failed.");
    } catch { setError("Could not complete Google sign-in. Please try again or use OTP."); }
    finally { setWorking(false); }
  }
  const message = status === "ambiguous" ? "This email is associated with multiple accounts. Use OTP to choose your account." : status === "cancelled" ? "Google sign-in was cancelled." : status === "error" ? "Google sign-in is temporarily unavailable." : "This Google email is not eligible for sign-in to this school. Use your registered email or WhatsApp OTP.";
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4"><section className="w-full max-w-md space-y-5 rounded-3xl border bg-white p-8 text-slate-900 shadow-xl">
    <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">SchoolDB · Secure sign-in</p>
    <h1 className="text-2xl font-bold">{status === "ready" ? "Google identity verified" : "Google sign-in"}</h1>
    {isSignedIn ? <Link href={"/" + schoolSlug} className="block rounded-xl bg-indigo-600 p-3 text-center font-semibold text-white">Open workspace</Link> : status === "ready" && !error ? <>
      <p className="text-sm text-slate-600">Continue to your existing school account.</p>
      <button type="button" disabled={!isLoaded || fetchStatus === "fetching" || working} onClick={() => void complete()} className="w-full rounded-xl bg-indigo-600 p-3 font-semibold text-white disabled:opacity-50">{working ? "Signing in…" : "Continue to SchoolDB"}</button>
    </> : <p role="alert" className="text-sm text-slate-600">{error || message}</p>}
    <Link href={"/" + schoolSlug + "/login"} className="block text-center text-sm font-semibold text-indigo-600">Back to OTP login</Link>
  </section></main>;
}
