import {
  Activity,
  BarChart3,
  Clock3,
  Globe2,
  Layers3,
  LogIn,
  Search,
  Smartphone,
  UserCheck,
  UserMinus,
  UsersRound,
} from "lucide-react";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/common/PageHeader";
import { CreateStaffAccountButton } from "@/features/users/StaffAccountActions";
import { canManageStaffAccount } from "@/features/users/staff-account-policy";
import { getStaffUsersPageData } from "@/features/users/service";
import {
  StaffUsersDirectory,
  type StaffUserRow,
} from "@/features/users/StaffUsersDirectory";
import { staffEmailDisplay } from "@/features/auth/staff-email-policy";
import { StaffAccessHealth } from "@/features/users/StaffAccessHealth";
import { DesignationsAndTemplatesManager } from "@/features/users/DesignationsAndTemplatesManager";
import { requireRole } from "@/lib/auth";
import { isAdmissionsSupportWorkspace } from "@/lib/route-access";

type Props = { params: Promise<{ schoolSlug: string }> };

export default async function StaffUsersPage({ params }: Props) {
  const { schoolSlug } = await params;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);

  const { accounts, clerkActivity, devices } = await getStaffUsersPageData(
    actor.schoolId,
  );

  const androidDevices = devices.filter(
    (device) => device.platform === "ANDROID",
  );
  const androidUserIds = new Set(androidDevices.map((device) => device.userId));
  const webUserIds = new Set(
    devices
      .filter((device) => device.platform === "WEB")
      .map((device) => device.userId),
  );

  const rows: StaffUserRow[] = accounts.map((account) => {
    const name =
      [account.user.firstName, account.user.lastName]
        .filter(Boolean)
        .join(" ") || "SchoolDB user";

    const canManage = canManageStaffAccount(actor, account);

    return {
      id: account.id,
      userId: account.userId,
      clerkUserId: account.user.clerkUserId,
      name,
      phone: account.user.phone || "",
      ...staffEmailDisplay(account),
      role: account.role,
      designation: account.designation || "",
      isActive: account.isActive,
      customPermissionsEnabled: account.customPermissionsEnabled,
      permissions: account.permissions,
      canManage,
      canEdit: actor.role === "SUPER_ADMIN" && canManage,
      isCurrentUser: account.userId === actor.userId,
      lastSignInAt: clerkActivity
        ? (clerkActivity.get(account.user.clerkUserId)?.lastSignInAt ?? null)
        : undefined,
      lastActiveAt: clerkActivity
        ? (clerkActivity.get(account.user.clerkUserId)?.lastActiveAt ?? null)
        : undefined,
      androidRegistered: androidUserIds.has(account.userId),
    };
  });

  const signedIn = clerkActivity
    ? rows.filter((account) => account.lastSignInAt).length
    : null;
  const neverSignedIn = signedIn === null ? null : rows.length - signedIn;
  // Server-rendered analytics intentionally use the request time as the rolling cutoff.
  // eslint-disable-next-line react-hooks/purity
  const requestTime = Date.now();
  const recentCutoff = requestTime - 30 * 24 * 60 * 60 * 1000;
  const recentlySignedIn = clerkActivity
    ? rows.filter(
        (account) =>
          account.lastSignInAt && account.lastSignInAt >= recentCutoff,
      ).length
    : null;
  const recentUsers = rows
    .filter(
      (account): account is StaffUserRow & { lastSignInAt: number } =>
        typeof account.lastSignInAt === "number",
    )
    .sort((a, b) => b.lastSignInAt - a.lastSignInAt)
    .slice(0, 6);
  const activityWindows = [
    { label: "Today", days: 1 },
    { label: "7 days", days: 7 },
    { label: "30 days", days: 30 },
    { label: "90 days", days: 90 },
  ].map((window) => ({
    ...window,
    value: clerkActivity
      ? rows.filter(
          (account) =>
            account.lastActiveAt &&
            account.lastActiveAt >=
              requestTime - window.days * 24 * 60 * 60 * 1000,
        ).length
      : null,
  }));
  const inactivityWindows = [30, 60, 90].map((days) => ({
    days,
    value: clerkActivity
      ? rows.filter(
          (account) =>
            account.lastSignInAt &&
            (!account.lastActiveAt ||
              account.lastActiveAt < requestTime - days * 24 * 60 * 60 * 1000),
        ).length
      : null,
  }));
  const roleAdoption = [...new Set(rows.map((account) => account.role))]
    .map((role) => {
      const roleRows = rows.filter((account) => account.role === role);
      const roleSignedIn = roleRows.filter(
        (account) => account.lastSignInAt,
      ).length;
      return {
        role,
        total: roleRows.length,
        signedIn: clerkActivity ? roleSignedIn : null,
        android: roleRows.filter((account) => account.androidRegistered).length,
      };
    })
    .sort((a, b) => b.total - a.total);
  const versionCounts = new Map<string, number>();
  for (const device of androidDevices) {
    const version = device.appVersion?.trim() || "Unknown";
    versionCounts.set(version, (versionCounts.get(version) ?? 0) + 1);
  }
  const androidVersions = [...versionCounts.entries()]
    .map(([version, count]) => ({ version, count }))
    .sort((a, b) => b.count - a.count || a.version.localeCompare(b.version));
  const observedVersions = androidVersions
    .filter((item) => item.version !== "Unknown")
    .map((item) => item.version)
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const latestObservedVersion = observedVersions[0] ?? null;

  return (
    <div className="schooldb-page-enter space-y-4 pb-8 sm:space-y-5">
      <PageHeader
        eyebrow="Identity & access"
        title="User Accounts"
        description="Monitor adoption, recent sign-ins, app registrations, roles, and staff access from one place."
        action={
          <CreateStaffAccountButton
            canCreateAdministrators={actor.role === "SUPER_ADMIN"}
            admissionsOnly={isAdmissionsSupportWorkspace(actor.school)}
          />
        }
      />

      <section
        aria-label="Account analytics"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <AnalyticsCard
          icon={UsersRound}
          label="Total users"
          value={rows.length}
          detail="Staff accounts"
        />
        <AnalyticsCard
          icon={UserCheck}
          label="Signed in"
          value={signedIn ?? "—"}
          detail="At least once"
          tone="emerald"
        />
        <AnalyticsCard
          icon={UserMinus}
          label="Never signed in"
          value={neverSignedIn ?? "—"}
          detail="Need onboarding"
          tone="amber"
        />
        <AnalyticsCard
          icon={Activity}
          label="Recent users"
          value={recentlySignedIn ?? "—"}
          detail="Signed in within 30 days"
          tone="violet"
        />
        <AnalyticsCard
          icon={Smartphone}
          label="Android users"
          value={androidUserIds.size}
          detail={`${androidDevices.length} registered device${androidDevices.length === 1 ? "" : "s"}`}
          tone="blue"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="premium-card overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-border/70 px-5 py-5 md:px-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-primary">
                <Clock3 className="size-4.5" />
              </div>
              <div>
                <h2 className="font-bold tracking-tight">Recent sign-ins</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Latest successful Clerk sign-ins
                </p>
              </div>
            </div>
            <span className="rounded-full bg-muted px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Live activity
            </span>
          </div>
          <div className="divide-y divide-border/60 px-5 md:px-6">
            {!clerkActivity ? (
              <EmptyAnalytics message="Clerk activity is temporarily unavailable." />
            ) : recentUsers.length === 0 ? (
              <EmptyAnalytics message="No staff member has signed in yet." />
            ) : (
              recentUsers.map((account) => (
                <RecentSignIn key={account.id} account={account} />
              ))
            )}
          </div>
        </div>

        <div className="premium-card overflow-hidden">
          <div className="border-b border-border/70 px-5 py-5 md:px-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent dark:text-brand-accent">
                <Smartphone className="size-4.5" />
              </div>
              <div>
                <h2 className="font-bold tracking-tight">Android adoption</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Signed-in app registrations
                </p>
              </div>
            </div>
          </div>
          <div className="p-5 md:p-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-4xl font-black tracking-tight tabular-nums">
                  {androidUserIds.size}
                </p>
                <p className="mt-1 text-sm font-medium text-muted-foreground">
                  users registered
                </p>
              </div>
              <div className="rounded-2xl bg-brand-accent/8 px-4 py-3 text-right">
                <p className="text-xl font-bold tabular-nums text-brand-accent dark:text-brand-accent">
                  {androidDevices.length}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Devices
                </p>
              </div>
            </div>
            <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary"
                style={{
                  width: `${rows.length ? Math.min(100, Math.round((androidUserIds.size / rows.length) * 100)) : 0}%`,
                }}
              />
            </div>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground">
              <span>
                {rows.length
                  ? Math.round((androidUserIds.size / rows.length) * 100)
                  : 0}
                % staff adoption
              </span>
              <span>{rows.length - androidUserIds.size} without app</span>
            </div>
            <p className="mt-5 rounded-xl bg-muted/40 px-3 py-2.5 text-[11px] leading-5 text-muted-foreground">
              Counts devices registered after a user signs into a SchoolDB
              Android app. Play Store download totals are managed separately in
              Google Play Console.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="adoption-insights"
        className="premium-card overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 px-5 py-5 md:px-7">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent dark:text-brand-accent">
              <BarChart3 className="size-4.5" />
            </div>
            <div>
              <h2 id="adoption-insights" className="font-bold tracking-tight">
                User adoption insights
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Current activity, role coverage, and app-version snapshot
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent/8 px-3 py-1.5 text-xs font-semibold text-brand-accent dark:text-brand-accent">
              <Smartphone className="size-3.5" />
              {androidUserIds.size} Android
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary dark:text-primary">
              <Globe2 className="size-3.5" />
              {webUserIds.size} Web push
            </span>
          </div>
        </div>

        <div className="grid divide-y divide-border/70 xl:grid-cols-3 xl:divide-x xl:divide-y-0">
          <AnalyticsPanel
            icon={Activity}
            title="Active users"
            description="Clerk activity windows"
          >
            <div className="space-y-4">
              {activityWindows.map((window) => (
                <ProgressRow
                  key={window.label}
                  label={window.label}
                  value={window.value}
                  total={rows.length}
                />
              ))}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
              {inactivityWindows.map((window) => (
                <div
                  key={window.days}
                  className="rounded-xl bg-amber-500/[0.06] px-2 py-2.5 text-center"
                >
                  <p className="text-lg font-black tabular-nums text-amber-700 dark:text-amber-300">
                    {window.value ?? "—"}
                  </p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                    {window.days}d inactive
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] leading-5 text-muted-foreground">
              Activity means Clerk recorded the user as active during the
              selected rolling window.
            </p>
          </AnalyticsPanel>

          <AnalyticsPanel
            icon={UsersRound}
            title="Adoption by role"
            description="Sign-in and Android coverage"
          >
            <div className="space-y-4">
              {roleAdoption.map((item) => (
                <div key={item.role}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold">
                      {roleLabel(item.role)}
                    </span>
                    <span className="text-muted-foreground">
                      {item.signedIn ?? "—"}/{item.total} signed in ·{" "}
                      {item.android} app
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${item.total && item.signedIn !== null ? Math.round((item.signedIn / item.total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              {roleAdoption.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No roles to analyse yet.
                </p>
              ) : null}
            </div>
          </AnalyticsPanel>

          <AnalyticsPanel
            icon={Layers3}
            title="Android versions"
            description={
              latestObservedVersion
                ? `Latest observed: ${latestObservedVersion}`
                : "No version reported"
            }
          >
            <div className="space-y-3">
              {androidVersions.slice(0, 6).map((item) => (
                <div
                  key={item.version}
                  className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2.5"
                >
                  <div>
                    <p className="text-xs font-semibold">
                      Version {item.version}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {item.version === latestObservedVersion
                        ? "Latest observed"
                        : item.version === "Unknown"
                          ? "Not reported"
                          : "Older observed version"}
                    </p>
                  </div>
                  <span className="rounded-lg bg-background px-2.5 py-1 text-xs font-bold tabular-nums shadow-sm">
                    {item.count}
                  </span>
                </div>
              ))}
              {androidVersions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No Android app registrations yet.
                </p>
              ) : null}
            </div>
          </AnalyticsPanel>
        </div>
      </section>

      {["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) && (
        <StaffAccessHealth records={rows} />
      )}

      <section className="premium-card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border/70 bg-gradient-to-r from-card via-card to-primary/4 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/10 dark:text-primary">
              <Search className="size-4" strokeWidth={2} />
            </div>

            <div>
              <p className="text-base font-bold tracking-tight text-foreground">
                Staff Directory
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Search by name, mobile number, designation, or filter by role
                and access status.
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/[0.07] px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 sm:flex">
            <span className="size-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.35)]" />
            Directory ready
          </div>
        </div>

        <div className="p-2 sm:p-3 md:p-4">
          <StaffUsersDirectory
            rows={rows}
            canCreateAdministrators={actor.role === "SUPER_ADMIN"}
          />
        </div>
      </section>

      {["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) && (
        <DesignationsAndTemplatesManager staffRows={rows} />
      )}
    </div>
  );
}

function AnalyticsCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "indigo",
}: {
  icon: typeof UsersRound;
  label: string;
  value: number | string;
  detail: string;
  tone?: "indigo" | "emerald" | "amber" | "violet" | "blue";
}) {
  const tones = {
    indigo: "bg-primary/10 text-primary dark:text-primary",
    emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    violet: "bg-brand-accent/10 text-brand-accent dark:text-brand-accent",
    blue: "bg-brand-accent/10 text-brand-accent dark:text-brand-accent",
  };

  return (
    <div className="premium-card min-w-0 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          <Icon className="size-4" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}

function AnalyticsPanel({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Activity;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="p-5 md:p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

function ProgressRow({
  label,
  value,
  total,
}: {
  label: string;
  value: number | null;
  total: number;
}) {
  const percentage =
    value !== null && total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold">{label}</span>
        <span className="text-muted-foreground">
          {value ?? "—"} {value !== null ? `· ${percentage}%` : ""}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function RecentSignIn({
  account,
}: {
  account: StaffUserRow & { lastSignInAt: number };
}) {
  const initials = account.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3 py-3.5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-[11px] font-black text-primary dark:text-primary">
        {initials || "U"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{account.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {account.designation || roleLabel(account.role)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-xs font-semibold">
          {formatSignIn(account.lastSignInAt)}
        </p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">
          {account.androidRegistered ? "Android connected" : "Web account"}
        </p>
      </div>
    </div>
  );
}

function EmptyAnalytics({ message }: { message: string }) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center py-8 text-center">
      <LogIn className="mb-3 size-7 text-muted-foreground/50" />
      <p className="text-sm font-medium text-muted-foreground">{message}</p>
    </div>
  );
}

function formatSignIn(timestamp: number) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(timestamp);
}

function roleLabel(role: string) {
  return role
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
