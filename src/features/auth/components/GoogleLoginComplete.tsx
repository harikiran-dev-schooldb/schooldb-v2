"use client";

import { useClerk, useSignIn, useUser } from "@clerk/nextjs";
import { SchoolSignInTransition, navigateAfterSchoolBrand } from "./SchoolSignInTransition";
import { applySchoolLogoBrandColor } from "@/lib/logo-brand-color";
import Link from "next/link";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isSelfServiceRole } from "@/lib/access-control";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function androidReturnUrl() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const challenge = params.get("challenge") ?? "";
  const status = params.get("status") ?? "";
  const code = params.get("code") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(challenge) || !["ready", "denied", "ambiguous", "cancelled", "error"].includes(status)) return null;
  if (status === "ready" && !/^[A-Za-z0-9_-]{1,5000}$/.test(code)) return null;
  const query = new URLSearchParams({ challenge, status, ...(status === "ready" ? { code } : {}) });
  return "com.schooldb.mobile://auth/google?" + query.toString();
}

export function AndroidGoogleComplete() {
  const androidReturn = useSyncExternalStore(subscribeToHash, androidReturnUrl, () => null);

  useEffect(() => {
    if (!androidReturn) return;
    const timer = window.setTimeout(() => {
      window.location.replace(androidReturn);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [androidReturn]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-8 text-card-foreground shadow-sm">
        <h1 className="text-2xl font-bold">Return to SchoolDB</h1>
        {androidReturn ? (
          <>
            <p className="text-sm text-muted-foreground">
              Opening the SchoolDB app automatically. If it doesn&apos;t open, tap the button below.
            </p>
            <a href={androidReturn} rel="noreferrer" className="block rounded-xl bg-primary p-3 text-center font-semibold text-primary-foreground">Open SchoolDB app</a>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Return to SchoolDB to start a new sign-in attempt.</p>
        )}
      </section>
    </main>
  );
}

type GoogleAccountChoice = { id: string; name: string; detail: string; role: string };

function GoogleAccountChooser({ schoolSlug, schoolName, schoolLogo }: { schoolSlug: string; schoolName: string; schoolLogo: string | null }) {
  const [accounts, setAccounts] = useState<GoogleAccountChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const endpoint = "/api/v1/public/auth/google/redeem";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list-students", schoolSlug }),
          cache: "no-store", signal: controller.signal,
        });
        const data = await response.json() as { accounts?: GoogleAccountChoice[] };
        if (!response.ok || !Array.isArray(data.accounts) || !data.accounts.length) throw new Error("Expired");
        if (!controller.signal.aborted) setAccounts(data.accounts);
      } catch {
        if (!controller.signal.aborted) setError("Your Google verification expired. Start sign-in again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [schoolSlug]);

  async function choose(accountId: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(accountId);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "select-student", schoolSlug, accountId }), cache: "no-store",
      });
      const data = await response.json() as { status?: string; code?: string; challenge?: string };
      if (!response.ok) throw new Error("Selection expired");
      const destination = new URL("/" + schoolSlug + "/login/google-complete", window.location.origin);
      if (data.status === "ready") {
        destination.searchParams.set("status", "ready");
      } else if (data.status === "android" && data.code && data.challenge) {
        destination.searchParams.set("status", "android");
        destination.hash = new URLSearchParams({ status: "ready", code: data.code, challenge: data.challenge }).toString();
      } else throw new Error("Invalid selection");
      window.location.replace(destination.toString());
    } catch {
      setError("Could not complete this sign-in. Return to SchoolDB and start again.");
      setBusy(null);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <SchoolLogo src={schoolLogo} schoolName={schoolName} className="size-12 rounded-xl" />
        <p className="text-xs font-bold uppercase tracking-widest text-primary">SchoolDB · {schoolName}</p>
        <h1 className="text-2xl font-bold tracking-tight">Choose your account</h1>
        <p className="text-sm leading-6 text-muted-foreground">Your Google email is verified. Select the school account you want to open.</p>
        {loading && <p role="status" className="text-sm text-muted-foreground">Loading your accounts…</p>}
        {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {!error && accounts.map(account => (
          <button key={account.id} type="button" disabled={busy !== null} onClick={() => void choose(account.id)}
            className="flex w-full items-center gap-3 rounded-xl border border-border p-4 text-left transition hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{account.name.trim().charAt(0).toUpperCase() || "S"}</span>
            <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{account.name}</span><span className="block text-xs text-muted-foreground">{account.role === "STUDENT" ? "Student · " + account.detail : account.role.replaceAll("_", " ")}</span></span>
            <span className="text-xs font-semibold text-primary">{busy === account.id ? "Opening…" : "Open"}</span>
          </button>
        ))}
        <p className="text-xs leading-5 text-muted-foreground">Only accounts linked to your verified email are listed. Students can switch between eligible sibling profiles after signing in. Staff and administrator access requires fresh sign-in.</p>
        <Link href={"/" + schoolSlug + "/login"} className="block text-center text-sm font-semibold text-primary">Back to sign-in</Link>
      </section>
    </main>
  );
}

export function GoogleLoginComplete({ schoolSlug, schoolName, schoolLogo, status }: { schoolSlug: string; schoolName: string; schoolLogo: string | null; status: string }) {
  const clerk = useClerk();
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
          const data = await res.json() as { token?: string; role?: string; bindGoogleSwitch?: boolean };
          if (!res.ok || !data.token) throw new Error("Google session expired.");
          const result = await signIn.ticket({ ticket: data.token });
          if (result.error || signIn.status !== "complete") throw new Error("Clerk sign-in failed.");
          const destination = "/" + schoolSlug + (data.role && isSelfServiceRole(data.role) ? "/my" : "");
          const final = await signIn.finalize({
            navigate: async ({ decorateUrl }) => {
              if (data.bindGoogleSwitch) {
                try {
                  const token = await clerk.session?.getToken();
                  const bound = await fetch("/api/v1/account-switch", {
                    method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug, ...(token ? { Authorization: "Bearer " + token } : {}) },
                    body: JSON.stringify({ action: "bind-google" }), cache: "no-store",
                  });
                  if (!bound.ok) throw new Error("Google account switching could not be enabled.");
                } catch (error) {
                  await clerk.session?.end().catch(() => undefined);
                  throw error;
                }
              }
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
  }, [status, isLoaded, isSignedIn, fetchStatus, schoolSlug, signIn, clerk]);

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

  if (status === "choose") return <GoogleAccountChooser schoolSlug={schoolSlug} schoolName={schoolName} schoolLogo={schoolLogo} />;
  if (status === "android") return <AndroidGoogleComplete />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-8 text-card-foreground shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">SchoolDB · Secure sign-in</p>
        <h1 className="text-2xl font-bold">Google sign-in</h1>
        <p role="alert" className="text-sm text-muted-foreground">{error || message}</p>
        {isSignedIn ? (
          <Link href={"/" + schoolSlug} className="block rounded-xl bg-primary p-3 text-center font-semibold text-primary-foreground">Open workspace</Link>
        ) : (
          <a href={`/api/v1/public/auth/google/start?schoolSlug=${encodeURIComponent(schoolSlug)}`} className="block rounded-xl bg-primary p-3 text-center font-semibold text-primary-foreground">Try Google again</a>
        )}
        <Link href={"/" + schoolSlug + "/login"} className="block text-center text-sm font-semibold text-primary">Back to OTP login</Link>
      </section>
    </main>
  );
}
