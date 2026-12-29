"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronRight,
  GraduationCap,
  LoaderCircle,
  Mail,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { AuthOrbitHero } from "./AuthOrbitHero";
import { GoogleSignInIcon } from "./GoogleSignInIcon";
import { useUser } from "@clerk/nextjs";
import { AndroidGoogleComplete } from "./GoogleLoginComplete";

type Workspace = { id: string; name: string; detail: string; role: string; schoolSlug: string; schoolName: string };

type SchoolGroup = {
  schoolSlug: string;
  schoolName: string;
  accounts: Workspace[];
};

const SCHOOL_ACCENTS = [
  "bg-primary/12 text-primary ring-primary/20 dark:bg-primary/15 dark:text-primary dark:ring-primary/25",
  "bg-brand-accent/12 text-brand-accent ring-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25",
  "bg-brand-accent/12 text-brand-accent ring-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25",
  "bg-brand-accent/12 text-brand-accent ring-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25",
  "bg-brand-accent/12 text-brand-accent ring-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25",
];

function getSchoolInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SC";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function getSchoolAccent(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return SCHOOL_ACCENTS[hash % SCHOOL_ACCENTS.length];
}

function formatRoleLabel(role: string): string {
  return role
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getRoleMeta(role: string) {
  const upper = role.toUpperCase();
  if (upper.includes("SUPER_ADMIN") || upper.includes("ADMIN")) {
    return {
      icon: ShieldCheck,
      badge: "bg-primary/10 text-primary border-primary/20 dark:bg-primary/15 dark:text-primary dark:border-primary/25",
      iconWrap: "bg-primary/10 text-primary dark:bg-primary/15 dark:text-primary",
    };
  }
  if (upper === "TEACHER" || upper === "STAFF") {
    return {
      icon: BookOpen,
      badge: "bg-brand-accent/10 text-brand-accent border-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:border-brand-accent/25",
      iconWrap: "bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent",
    };
  }
  if (upper === "STUDENT") {
    return {
      icon: GraduationCap,
      badge: "bg-brand-accent/10 text-brand-accent border-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:border-brand-accent/25",
      iconWrap: "bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent",
    };
  }
  if (upper === "PARENT") {
    return {
      icon: Users,
      badge: "bg-brand-accent/10 text-brand-accent border-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:border-brand-accent/25",
      iconWrap: "bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent",
    };
  }
  return {
    icon: UserCheck,
    badge: "bg-muted text-muted-foreground border-border",
    iconWrap: "bg-primary/10 text-primary",
  };
}

function getDistinctDetail(role: string, detail: string): string | null {
  const cleaned = detail.trim();
  if (!cleaned) return null;
  const normalizedRole = role.replaceAll("_", " ").trim().toLowerCase();
  if (cleaned.toLowerCase() === normalizedRole) return null;
  return cleaned;
}

export function UniversalGoogleLogin({ status }: { status: string }) {
  const { isSignedIn, user } = useUser();
  const [accounts, setAccounts] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(status === "choose");
  const [busy, setBusy] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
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

  const schoolGroups = useMemo<SchoolGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? accounts.filter(
          (a) =>
            a.schoolName.toLowerCase().includes(q) ||
            a.schoolSlug.toLowerCase().includes(q) ||
            a.name.toLowerCase().includes(q) ||
            a.role.replaceAll("_", " ").toLowerCase().includes(q) ||
            a.detail.toLowerCase().includes(q),
        )
      : accounts;

    const map = new Map<string, SchoolGroup>();
    for (const account of filtered) {
      const existing = map.get(account.schoolSlug);
      if (existing) {
        existing.accounts.push(account);
      } else {
        map.set(account.schoolSlug, {
          schoolSlug: account.schoolSlug,
          schoolName: account.schoolName,
          accounts: [account],
        });
      }
    }
    return Array.from(map.values());
  }, [accounts, searchQuery]);

  const totalSchoolCount = useMemo(
    () => new Set(accounts.map((a) => a.schoolSlug)).size,
    [accounts],
  );

  async function select(account: Workspace) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setSelectedKey(`${account.schoolSlug}:${account.id}`);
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
      setSelectedKey(null);
      submitting.current = false;
    }
  }

  if (status === "android") return <AndroidGoogleComplete />;
  const activeSchool = user?.publicMetadata?.schoolSlug;
  const activePath = typeof activeSchool === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(activeSchool) ? "/" + activeSchool : "/choose-school";
  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-background px-4 py-5 text-foreground sm:px-7 lg:px-9 lg:py-7 xl:px-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="schooldb-anime-speedlines absolute left-1/2 top-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]" />
        <div className="schooldb-anime-slash schooldb-anime-slash-one" />
        <span className="absolute left-4 top-4 h-7 w-7 border-l-2 border-t-2 border-primary/40 sm:left-7 sm:top-6" />
        <span className="absolute right-4 top-4 h-7 w-7 border-r-2 border-t-2 border-primary/40 sm:right-7 sm:top-6" />
        <span className="absolute bottom-4 left-4 h-7 w-7 border-b-2 border-l-2 border-brand-accent/45 sm:bottom-6 sm:left-7" />
        <span className="absolute bottom-4 right-4 h-7 w-7 border-b-2 border-r-2 border-brand-accent/45 sm:bottom-6 sm:right-7" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_20%,color-mix(in_srgb,var(--primary)_13%,transparent),transparent_45%),radial-gradient(ellipse_at_85%_75%,color-mix(in_srgb,var(--brand-accent)_11%,transparent),transparent_45%)]" aria-hidden="true" />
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
      <div className="relative z-10 mx-auto grid min-h-[calc(100dvh-110px)] w-full min-w-0 max-w-[1680px] items-center gap-8 py-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(460px,0.8fr)] xl:gap-10 xl:py-4">
        <AuthOrbitHero />
        <section aria-labelledby="universal-login-heading" className="mx-auto w-full min-w-0 max-w-[540px] xl:ml-auto xl:mr-0">
          <div className="schooldb-auth-card relative overflow-hidden rounded-[30px] border border-border bg-card p-5 text-card-foreground shadow-xl shadow-primary/10 sm:rounded-[36px] sm:p-8 xl:p-9">
            <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-20 -top-20 size-52 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Image src="/schooldb-app-logo.png" alt="" width={44} height={44} className="size-11 rounded-2xl object-cover" />
                  <div>
                    <p className="text-sm font-extrabold">SchoolDB</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">School management platform</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                  <ShieldCheck className="size-3.5" aria-hidden="true" /> Verified
                </span>
              </div>

              <h1 id="universal-login-heading" className="mt-5 text-3xl font-black tracking-[-0.04em] sm:text-[2.25rem]">
                {status === "choose" ? "Choose your workspace" : "Welcome to SchoolDB"}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {status === "choose"
                  ? "Your Google identity is verified. Select a school and profile to continue."
                  : "Sign in with your registered Google email. No school code required."}
              </p>

              {status === "choose" && !loading && !error && accounts.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-semibold text-muted-foreground">
                    <Building2 className="size-3.5 text-primary" aria-hidden="true" />
                    {totalSchoolCount} {totalSchoolCount === 1 ? "school" : "schools"} · {accounts.length} {accounts.length === 1 ? "profile" : "profiles"}
                  </span>
                </div>
              )}

              <div className="mt-5 space-y-3" aria-busy={loading || busy}>
                {status === "denied" && <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">No eligible workspace was found. Check your registered email or use school-specific login.</p>}
                {(status === "cancelled" || status === "error") && <p role="alert" className="rounded-2xl bg-muted p-3 text-sm text-muted-foreground">Google sign-in could not be completed. Try again.</p>}
                {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
                {loading && (
                  <div role="status" className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-sm font-medium text-muted-foreground">
                    <LoaderCircle className="size-4 text-primary motion-safe:animate-spin" aria-hidden="true" />
                    Finding your workspaces…
                  </div>
                )}

                {!error && accounts.length >= 4 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by school, name, or role…"
                      aria-label="Filter workspaces"
                      className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-3.5 text-sm shadow-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                    />
                  </div>
                )}

                {!error && schoolGroups.length > 0 && (
                  <div className="max-h-[390px] space-y-3 overflow-y-auto pr-0.5">
                    {schoolGroups.map((group) => {
                      const accent = getSchoolAccent(group.schoolSlug);
                      const initials = getSchoolInitials(group.schoolName);

                      return (
                        <div
                          key={group.schoolSlug}
                          className="overflow-hidden rounded-2xl border border-border/90 bg-card shadow-xs transition-shadow hover:shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-card px-4 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tracking-tight ring-1 ring-inset ${accent}`}
                                aria-hidden="true"
                              >
                                {initials}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-extrabold uppercase tracking-wide text-foreground">
                                  {group.schoolName}
                                </p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  /{group.schoolSlug}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground ring-1 ring-border/70">
                              {group.accounts.length} {group.accounts.length === 1 ? "profile" : "profiles"}
                            </span>
                          </div>

                          <div className="divide-y divide-border/60">
                            {group.accounts.map((account) => {
                              const rowKey = `${account.schoolSlug}:${account.id}`;
                              const isOpening = selectedKey === rowKey;
                              const roleMeta = getRoleMeta(account.role);
                              const RoleIcon = roleMeta.icon;
                              const extraDetail = getDistinctDetail(account.role, account.detail);

                              return (
                                <button
                                  type="button"
                                  key={rowKey}
                                  disabled={busy}
                                  onClick={() => void select(account)}
                                  className={`group flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed ${
                                    isOpening
                                      ? "bg-primary/8"
                                      : "hover:bg-primary/[0.04] disabled:opacity-55"
                                  }`}
                                >
                                  <span
                                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${roleMeta.iconWrap}`}
                                    aria-hidden="true"
                                  >
                                    <RoleIcon className="size-4" />
                                  </span>

                                  <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-2">
                                      <span className="truncate text-sm font-bold text-foreground">
                                        {account.name}
                                      </span>
                                      <span
                                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${roleMeta.badge}`}
                                      >
                                        {formatRoleLabel(account.role)}
                                      </span>
                                    </span>
                                    {extraDetail && (
                                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                        {extraDetail}
                                      </span>
                                    )}
                                  </span>

                                  {isOpening ? (
                                    <LoaderCircle className="size-4 shrink-0 text-primary motion-safe:animate-spin" aria-hidden="true" />
                                  ) : (
                                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!error && accounts.length > 0 && schoolGroups.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                    No matching schools or profiles for &ldquo;{searchQuery}&rdquo;.
                  </p>
                )}

                {status !== "choose" || error ? isSignedIn
                  ? <Link href={activePath} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-center text-sm font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring">Open workspace <ArrowRight className="size-4" aria-hidden="true" /></Link>
                  : <button
                    type="button"
                    onClick={() => {
                      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                      window.location.assign("/api/v1/public/auth/google/start");
                    }}
                    className="schooldb-primary-action flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white! " aria-hidden="true"><GoogleSignInIcon /></span> Continue with Google <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </button> : null}

                <Link href="/choose-school" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-center text-sm font-semibold text-foreground shadow-xs transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring">
                  <Mail className="size-4 shrink-0 text-primary" aria-hidden="true" /> School-specific login · Email / WhatsApp OTP
                </Link>
              </div>
              <p className="mt-5 flex items-start gap-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> Only active, eligible school memberships are available. School privacy settings still apply.
              </p>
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
