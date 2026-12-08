"use client";

import { useSignIn, useUser } from "@clerk/nextjs";
import { SchoolSignInTransition, navigateAfterSchoolBrand } from "./SchoolSignInTransition";
import { applySchoolLogoBrandColor } from "@/lib/logo-brand-color";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isSelfServiceRole } from "@/lib/access-control";

export function GoogleLoginComplete({ schoolSlug, schoolName, schoolLogo, status }: { schoolSlug: string; schoolName: string; schoolLogo: string | null; status: string }) {
  const { signIn, fetchStatus } = useSignIn();
  const { isLoaded, isSignedIn } = useUser();
  const started = useRef(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void applySchoolLogoBrandColor(schoolSlug, schoolLogo, controller.signal);
    return () => controller.abort();
  }, [schoolSlug, schoolLogo]);

  useEffect(() => {
    if (status !== "ready" || !isLoaded || fetchStatus === "fetching" || started.current) return;

    // Schedule after the effect so Strict Mode's setup/cleanup cannot redeem
    // a single-use ticket twice. Once started, keep the attempt across renders.
    const timer = window.setTimeout(() => {
      if (started.current) return;
      started.current = true;

      if (isSignedIn) {
        setVerified(true);
        navigateAfterSchoolBrand("/" + schoolSlug);
        return;
      }

      async function complete() {
        try {
          const res = await fetch("/api/v1/public/auth/google/redeem", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ schoolSlug }),
            cache: "no-store",
          });
          const data = await res.json() as { token?: string; role?: string };
          if (!res.ok || !data.token) throw new Error("Google session expired.");
          const result = await signIn.ticket({ ticket: data.token });
          if (result.error || signIn.status !== "complete") throw new Error("Clerk sign-in failed.");
          const destination = "/" + schoolSlug + (data.role && isSelfServiceRole(data.role) ? "/my" : "");
          const final = await signIn.finalize({
            navigate: ({ decorateUrl }) => {
              setVerified(true);
              navigateAfterSchoolBrand(decorateUrl(destination));
            },
          });
          if (final.error) throw new Error("Sign-in failed.");
        } catch {
          setError("Could not complete Google sign-in. Please try again or use OTP.");
        }
      }

      void complete();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [status, isLoaded, isSignedIn, fetchStatus, schoolSlug, signIn]);

  const message = status === "ambiguous"
    ? "This email is associated with multiple accounts. Use OTP to choose your account."
    : status === "cancelled"
      ? "Google sign-in was cancelled."
      : status === "error"
        ? "Google sign-in is temporarily unavailable."
        : "This Google email is not eligible for sign-in to this school. Use your registered email or WhatsApp OTP.";

  if (status === "ready" && !error) {
    return <SchoolSignInTransition schoolName={schoolName} schoolLogo={schoolLogo} verified={verified} />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-md space-y-5 rounded-3xl border bg-white p-8 text-slate-900 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">SchoolDB · Secure sign-in</p>
        <h1 className="text-2xl font-bold">Google sign-in</h1>
        <p role="alert" className="text-sm text-slate-600">{error || message}</p>
        {isSignedIn ? (
          <Link href={"/" + schoolSlug} className="block rounded-xl bg-indigo-600 p-3 text-center font-semibold text-white">Open workspace</Link>
        ) : (
          <a href={`/api/v1/public/auth/google/start?schoolSlug=${encodeURIComponent(schoolSlug)}`} className="block rounded-xl bg-indigo-600 p-3 text-center font-semibold text-white">Try Google again</a>
        )}
        <Link href={"/" + schoolSlug + "/login"} className="block text-center text-sm font-semibold text-indigo-600">Back to OTP login</Link>
      </section>
    </main>
  );
}
