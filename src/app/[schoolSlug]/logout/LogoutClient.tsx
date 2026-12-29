"use client";

import { useEffect } from "react";
import { useClerk } from "@clerk/nextjs";
import { LogOut, ShieldCheck } from "lucide-react";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { disableBrowserPush } from "@/lib/browser-push";

export function LogoutClient({
  schoolSlug,
  schoolName,
  schoolLogo,
}: {
  schoolSlug: string;
  schoolName: string;
  schoolLogo: string | null;
}) {
  const { signOut } = useClerk();

  useEffect(() => {
    if (!schoolSlug) return;

    const logout = async () => {
      // Disable the authenticated server-side device record before Clerk ends
      // the session, then remove the local browser subscription as a fallback.
      try {
        await fetch(`/${schoolSlug}/logout/audit`, {
          method: "POST",
          signal: AbortSignal.timeout(2500),
        }).catch(() => undefined);
        await disableBrowserPush(schoolSlug);
      } finally {
        await signOut({
          redirectUrl: `/${schoolSlug}/login`,
        });
      }
    };

    void logout();
  }, [schoolSlug, signOut]);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-28 -top-28 size-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-28 -right-28 size-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div
          role="status"
          aria-live="polite"
          className="premium-card rounded-3xl border border-border/80 bg-card p-8 text-center shadow-lg"
        >
          <SchoolLogo
            src={schoolLogo}
            schoolName={schoolName}
            sizes="56px"
            className="mx-auto mb-5 size-14 rounded-2xl shadow-md"
          />

          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            {schoolName}
          </p>

          <div className="mx-auto my-4 flex size-11 items-center justify-center rounded-full border border-border/80 bg-muted/40">
            <LogOut className="size-5 text-primary" aria-hidden="true" />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Signing you out
          </h1>

          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
            Please wait while we clear device alerts and securely end your {schoolName} session.
          </p>

          <div
            aria-hidden="true"
            className="mx-auto mt-7 h-1.5 w-36 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
          </div>

          <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-border/70 bg-muted/30 px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Securely ending session
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {schoolName}. Powered by SchoolDB.
        </p>
      </div>
    </main>
  );
}
