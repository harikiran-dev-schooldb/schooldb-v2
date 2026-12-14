"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronRight, LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { AuthOrbitHero } from "./AuthOrbitHero";
import { GoogleSignInIcon } from "./GoogleSignInIcon";
import { useUser } from "@clerk/nextjs";
import { AndroidGoogleComplete } from "./GoogleLoginComplete";

type Workspace = { id: string; name: string; detail: string; role: string; schoolSlug: string; schoolName: string };

export function UniversalGoogleLogin({ status }: { status: string }) {
  const { isSignedIn, user } = useUser();
  const [accounts, setAccounts] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(status === "choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  useEffect(() => {
    if (status !== "choose") return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/v1/public/auth/google/redeem", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list-workspaces" }), signal: controller.signal, cache: "no-store",
        });
        const data = await response.json() as { accounts?: Workspace[] };
        if (!response.ok || !Array.isArray(data.accounts) || !data.accounts.length) throw new Error("Expired");
        if (!controller.signal.aborted) setAccounts(data.accounts);
      } catch {
        if (!controller.signal.aborted) setError("Verification expired. Start Google sign-in again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [status]);

  async function select(account: Workspace) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const response = await fetch("/api/v1/public/auth/google/redeem", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "select-workspace", accountId: account.id, schoolSlug: account.schoolSlug }), cache: "no-store",
      });
      const data = await response.json() as { status?: string; schoolSlug?: string; code?: string; challenge?: string };
      if (!response.ok) throw new Error("Selection expired");
      if (data.status === "ready" && data.schoolSlug === account.schoolSlug) {
        window.location.replace("/" + account.schoolSlug + "/login/google-complete?status=ready");
      } else if (data.status === "android" && data.challenge && data.code) {
        const destination = new URL("/login?status=android", window.location.origin);
        destination.hash = new URLSearchParams({ status: "ready", challenge: data.challenge, code: data.code }).toString();
        window.location.replace(destination.toString());
      } else throw new Error("Invalid response");
    } catch {
      setError("Could not open this workspace. Start sign-in again.");
      setBusy(false);
    }
  }

  if (status === "android") return <AndroidGoogleComplete />;
  const activeSchool = user?.publicMetadata?.schoolSlug;
  const activePath = typeof activeSchool === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(activeSchool) ? "/" + activeSchool : "/choose-school";
  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-background px-4 py-5 text-foreground sm:px-7 lg:px-9 lg:py-7 xl:px-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_20%,rgba(99,102,241,.13),transparent_45%),radial-gradient(ellipse_at_85%_75%,rgba(139,92,246,.11),transparent_45%)]" aria-hidden="true" />
      <div className="schooldb-aurora schooldb-aurora-one" aria-hidden="true" />
      <div className="schooldb-aurora schooldb-aurora-two" aria-hidden="true" />
      <div className="schooldb-auth-stars pointer-events-none absolute inset-0" aria-hidden="true" />
      <header className="relative z-10 mx-auto flex w-full max-w-[1680px] items-center justify-between gap-3">
        <Link href="/" className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
          <Image src="/schooldb-app-logo.png" alt="" width={48} height={48} priority className="schooldb-logo-glow size-11 shrink-0 rounded-2xl object-cover shadow-lg shadow-primary/15 sm:size-12" />
          <span className="min-w-0">
            <span className="block text-xl font-black tracking-tight">SchoolDB</span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Smarter schools · brighter futures</span>
          </span>
        </Link>
        <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground sm:flex">
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" /> Secure workspace
        </span>
      </header>
      <div className="relative z-10 mx-auto grid min-h-[calc(100dvh-110px)] w-full min-w-0 max-w-[1680px] items-center gap-8 py-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(440px,0.8fr)] xl:gap-10 xl:py-4">
        <AuthOrbitHero />
        <section aria-labelledby="universal-login-heading" className="mx-auto w-full min-w-0 max-w-[530px] xl:ml-auto xl:mr-0">
          <div className="schooldb-auth-card relative overflow-hidden rounded-[30px] border border-border bg-card p-5 text-card-foreground shadow-xl shadow-primary/10 sm:rounded-[36px] sm:p-8 xl:p-9">
            <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-20 -top-20 size-52 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <div className="flex items-center gap-3">
                <Image src="/schooldb-app-logo.png" alt="" width={44} height={44} className="size-11 rounded-2xl object-cover" />
                <div><p className="text-sm font-extrabold">SchoolDB</p><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">School management platform</p></div>
              </div>
              <p className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary"><ShieldCheck className="size-3.5" aria-hidden="true" /> Secure sign-in</p>
              <h1 id="universal-login-heading" className="mt-4 text-3xl font-black tracking-[-0.05em] sm:text-[2.45rem]">{status === "choose" ? "Choose your workspace" : "Welcome to SchoolDB"}</h1>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{status === "choose" ? "Your Google identity is verified. Choose an authorized school and profile." : "Sign in with your registered Google email. No school code required."}</p>
              <div className="mt-6 space-y-3" aria-busy={loading || busy}>
                {status === "denied" && <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">No eligible workspace was found. Check your registered email or use school-specific login.</p>}
                {(status === "cancelled" || status === "error") && <p role="alert" className="rounded-2xl bg-muted p-3 text-sm text-muted-foreground">Google sign-in could not be completed. Try again.</p>}
                {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
                {loading && <p role="status" className="flex items-center gap-2 rounded-2xl bg-muted p-4 text-sm"><LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Finding your workspaces…</p>}
                {!error && accounts.map(account => (
                  <button type="button" key={account.schoolSlug + ":" + account.id} disabled={busy} onClick={() => void select(account)}
                    className="group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl border border-border bg-background p-4 text-left transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1 break-words"><span className="block text-xs font-bold uppercase text-primary">{account.schoolName}</span><span className="mt-1 block font-semibold">{account.name}</span><span className="block text-xs text-muted-foreground">{account.role.replaceAll("_", " ")} · {account.detail}</span></span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                ))}
                {status !== "choose" || error ? isSignedIn
                  ? <Link href={activePath} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-center text-sm font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring">Open workspace <ArrowRight className="size-4" aria-hidden="true" /></Link>
                  : <button type="button" onClick={() => window.location.assign("/api/v1/public/auth/google/start")} className="schooldb-primary-action flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-ring">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white! " aria-hidden="true"><GoogleSignInIcon /></span> Continue with Google <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </button> : null}
                <Link href="/choose-school" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-center text-sm font-bold transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring"><Mail className="size-4 shrink-0 text-primary" aria-hidden="true" /> School-specific login · Email / WhatsApp OTP</Link>
              </div>
              <p className="mt-6 flex items-start gap-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> Only active, eligible school memberships are available. School privacy settings still apply.</p>
            </div>
          </div>
          <nav aria-label="Privacy and security" className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
            <Link href="/security" className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">Security</Link>
            <Link href="/privacy-policy" className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">Privacy</Link>
            <Link href="/contact" className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">Access help</Link>
          </nav>
        </section>
      </div>
    </main>
  );
}
