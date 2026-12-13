"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-lg space-y-5 rounded-3xl border bg-white p-6 text-slate-900 shadow-xl sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">SchoolDB · Secure workspace</p>
        <h1 className="text-3xl font-bold tracking-tight">{status === "choose" ? "Choose your workspace" : "Welcome to SchoolDB"}</h1>
        <p className="text-sm leading-6 text-slate-600">{status === "choose" ? "Your Google identity is verified. Choose an authorized school and profile." : "Sign in with your registered Google email. No school code required."}</p>
        {status === "denied" && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm">No eligible workspace was found. Check your registered email or use school-specific login.</p>}
        {(status === "cancelled" || status === "error") && <p role="alert" className="text-sm text-slate-600">Google sign-in could not be completed. Try again.</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {loading && <p role="status" className="text-sm">Finding your workspaces…</p>}
        {!error && accounts.map(account => (
          <button type="button" key={account.schoolSlug + ":" + account.id} disabled={busy} onClick={() => void select(account)}
            className="block w-full rounded-xl border border-slate-200 p-4 text-left hover:border-indigo-500 hover:bg-indigo-50 disabled:opacity-60">
            <span className="block text-xs font-bold uppercase text-indigo-600">{account.schoolName}</span>
            <span className="mt-1 block font-semibold">{account.name}</span>
            <span className="block text-xs text-slate-500">{account.role.replaceAll("_", " ")} · {account.detail}</span>
          </button>
        ))}
        {status !== "choose" || error ? isSignedIn
          ? <Link href={activePath} className="block rounded-xl bg-indigo-600 p-3 text-center font-semibold text-white">Open workspace</Link>
          : <button type="button" onClick={() => window.location.assign("/api/v1/public/auth/google/start")} className="block w-full rounded-xl bg-indigo-600 p-3 text-center font-semibold text-white">Continue with Google</button> : null}
        <Link href="/choose-school" className="block rounded-xl border p-3 text-center font-semibold">School-specific login · Email / WhatsApp OTP</Link>
        <p className="text-xs text-slate-500">Only active, eligible school memberships are available. School privacy settings still apply.</p>
      </section>
    </main>
  );
}
