"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  LoaderCircle,
  LogOut,
  UserRoundCog,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import {
  finishAccountSwitchTransition,
  startAccountSwitchTransition,
} from "@/components/layout/AccountSwitchTransition";

type AccountChoice = {
  id: string;
  clerkUserId: string;
  role: string;
  name: string;
  detail: string;
  current: boolean;
};

type ApiEnvelope<T> = { success: boolean; data: T; message?: string };

function formatRole(role: string) {
  return role
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AccountSwitcher({
  schoolSlug,
  schoolName,
  schoolLogo,
}: {
  schoolSlug: string;
  schoolName: string;
  schoolLogo: string | null;
}) {
  const clerk = useClerk();
  const { fetchStatus, signIn } = useSignIn();
  const [accounts, setAccounts] = useState<AccountChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/v1/account-switch", {
          headers: { "x-school-slug": schoolSlug },
          cache: "no-store",
          signal: controller.signal,
        });
        const result = (await response.json()) as ApiEnvelope<{
          accounts: AccountChoice[];
        }>;
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load your accounts.");
        }
        setAccounts(result.data.accounts);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load your accounts.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [schoolSlug]);

  async function navigateToPortal() {
    window.sessionStorage.setItem("schooldb-workspace-transition", schoolSlug);
    window.location.assign(new URL(`/${schoolSlug}`, window.location.origin).toString());
  }

  async function switchAccount(account: AccountChoice) {
    if (account.current || switchingId || fetchStatus === "fetching") return;
    setSwitchingId(account.id);
    startAccountSwitchTransition({ schoolName, schoolLogo });
    window.sessionStorage.setItem("schooldb-workspace-transition", schoolSlug);
    setError(null);
    try {
      const response = await fetch("/api/v1/account-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug },
        body: JSON.stringify({ accountId: account.id }),
      });
      const result = (await response.json()) as ApiEnvelope<{
        current: boolean;
        token: string | null;
        switchProof?: string;
      }>;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Account switch failed.");
      }
      if (result.data.current) return void (await navigateToPortal());
      if (!result.data.token) throw new Error("Account switch could not be completed.");

      // End all active sessions on this Clerk client without triggering Clerk's
      // top-level post-sign-out navigation, which briefly exposes the public
      // schooldb.co.in page before the replacement ticket is redeemed.
      const endActiveSessions = async () => {
        const activeSessions = clerk.client?.signedInSessions ?? [];
        const targets = activeSessions.length > 0
          ? activeSessions
          : clerk.session
            ? [clerk.session]
            : [];
        for (const active of targets) {
          await active.end().catch(() => undefined);
        }
        await clerk.setActive({ session: null }).catch(() => undefined);
      };

      await endActiveSessions();

      let ticketResult = await signIn.ticket({ ticket: result.data.token });
      if (ticketResult.error) {
        const message = ticketResult.error.message ?? "";
        const code = "code" in ticketResult.error ? String(ticketResult.error.code) : "";
        if (code === "session_exists" || /already signed in/i.test(message)) {
          await endActiveSessions();
          await new Promise((resolve) => setTimeout(resolve, 150));
          ticketResult = await signIn.ticket({ ticket: result.data.token });
        }
      }
      if (ticketResult.error) throw ticketResult.error;
      if (signIn.status !== "complete") {
        throw new Error("Account switch could not be completed.");
      }
      const finalizeResult = await signIn.finalize({
        navigate: async ({ decorateUrl }) => {
          if (result.data.switchProof) {
            try {
              const token = await clerk.session?.getToken();
              const bound = await fetch("/api/v1/account-switch", {
                method: "POST", headers: { "Content-Type": "application/json", "x-school-slug": schoolSlug, ...(token ? { Authorization: "Bearer " + token } : {}) },
                body: JSON.stringify({ action: "bind-google", proof: result.data.switchProof }), cache: "no-store",
              });
              if (!bound.ok) throw new Error("Secure switching could not be renewed. Sign in again.");
            } catch (error) {
              await clerk.session?.end().catch(() => undefined);
              throw error;
            }
          }
          window.location.assign(decorateUrl(`/${schoolSlug}`));
        },
      });
      if (finalizeResult.error) throw finalizeResult.error;
    } catch (switchError) {
      setError(
        switchError instanceof Error
          ? switchError.message
          : "Account switch failed.",
      );
      window.sessionStorage.removeItem("schooldb-workspace-transition");
      finishAccountSwitchTransition();
      setSwitchingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-lg">
        <Button asChild variant="ghost" className="mb-4">
          <Link href={`/${schoolSlug}`}>
            <ArrowLeft className="size-4" />
            Back to portal
          </Link>
        </Button>
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <SchoolLogo src={schoolLogo} schoolName={schoolName} className="mb-3 size-12 rounded-xl" />
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            {schoolName}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Switch account or role</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Choose another linked profile. No new Google sign-in or OTP is needed while switching access is valid.
          </p>

          {loading ? (
            <div role="status" aria-label="Loading accounts" className="flex min-h-32 items-center justify-center"><LoaderCircle className="size-7 animate-spin text-primary" /></div>
          ) : error && accounts.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>
          ) : (
            <div className="mt-6 space-y-3">
              {accounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  disabled={account.current || switchingId !== null}
                  onClick={() => void switchAccount(account)}
                  className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary/60 hover:bg-primary/5 disabled:cursor-default disabled:border-emerald-500/35 disabled:bg-emerald-500/[0.06]"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><UserRoundCog className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold">{account.name}</span>
                    <span className="text-xs text-muted-foreground">{formatRole(account.role)}{account.detail ? ` · ${account.detail}` : ""}</span>
                  </span>
                  {switchingId === account.id ? <LoaderCircle className="size-5 animate-spin" /> : account.current ? <CheckCircle2 className="size-5 text-emerald-600" /> : <ChevronRight className="size-5 text-muted-foreground" />}
                </button>
              ))}
              {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            </div>
          )}

          <div className="mt-7 border-t pt-5">
            <Button asChild variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Link href={`/${schoolSlug}/logout`}><LogOut className="size-4" />Sign out completely</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
