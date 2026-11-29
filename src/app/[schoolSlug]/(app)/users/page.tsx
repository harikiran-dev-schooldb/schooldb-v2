import {
  Activity,
  Clock3,
  LogIn,
  Search,
  Smartphone,
  UserCheck,
  UserMinus,
  UsersRound,
} from "lucide-react";
import { clerkClient } from "@clerk/nextjs/server";

import { PageHeader } from "@/components/common/PageHeader";
import { CreateStaffAccountButton } from "@/features/users/StaffAccountActions";
import {
  canManageStaffAccount,
  STAFF_ACCOUNT_ROLES,
} from "@/features/users/staff-account-policy";
import {
  StaffUsersDirectory,
  type StaffUserRow,
} from "@/features/users/StaffUsersDirectory";
import { staffEmailDisplay } from "@/features/auth/staff-email-policy";
import { StaffAccessHealth } from "@/features/users/StaffAccessHealth";
import { requireRole } from "@/lib/auth";
import { isAdmissionsSupportWorkspace } from "@/lib/route-access";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ schoolSlug: string }> };

export default async function StaffUsersPage({ params }: Props) {
  const { schoolSlug } = await params;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);

  const accounts = await prisma.membership.findMany({
    where: {
      schoolId: actor.schoolId,
      role: {
        in: [...STAFF_ACCOUNT_ROLES],
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      role: true,
      designation: true,
      isActive: true,
      customPermissionsEnabled: true,
      permissions: true,
      userId: true,
      loginEmail:true, loginEmailManaged:true, loginEmailVerifiedAt:true,
      user: {
        select: {
          clerkUserId: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
        },
      },
    },
  });

  const userIds = accounts.map((account) => account.userId);
  const [clerkActivity, androidDevices] = await Promise.all([
    loadClerkActivity(accounts.map((account) => account.user.clerkUserId)),
    userIds.length
      ? prisma.pushDevice.findMany({
          where: {
            schoolId: actor.schoolId,
            userId: { in: userIds },
            platform: "ANDROID",
            enabled: true,
          },
          select: { userId: true, lastSeenAt: true },
        })
      : [],
  ]);

  const androidUserIds = new Set(androidDevices.map((device) => device.userId));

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
      androidRegistered: androidUserIds.has(account.userId),
    };
  });

  const signedIn = clerkActivity
    ? rows.filter((account) => account.lastSignInAt).length
    : null;
  const neverSignedIn = signedIn === null ? null : rows.length - signedIn;
  // Server-rendered analytics intentionally use the request time as the rolling cutoff.
  // eslint-disable-next-line react-hooks/purity
  const recentCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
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

  return (
    <div className="schooldb-page-enter space-y-7 pb-12">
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

      <section aria-label="Account analytics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <AnalyticsCard icon={UsersRound} label="Total users" value={rows.length} detail="Staff accounts" />
        <AnalyticsCard icon={UserCheck} label="Signed in" value={signedIn ?? "—"} detail="At least once" tone="emerald" />
        <AnalyticsCard icon={UserMinus} label="Never signed in" value={neverSignedIn ?? "—"} detail="Need onboarding" tone="amber" />
        <AnalyticsCard icon={Activity} label="Recent users" value={recentlySignedIn ?? "—"} detail="Signed in within 30 days" tone="violet" />
        <AnalyticsCard icon={Smartphone} label="Android users" value={androidUserIds.size} detail={`${androidDevices.length} registered device${androidDevices.length === 1 ? "" : "s"}`} tone="blue" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-border/70 px-5 py-5 md:px-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"><Clock3 className="size-4.5" /></div>
              <div><h2 className="font-bold tracking-tight">Recent sign-ins</h2><p className="mt-0.5 text-xs text-muted-foreground">Latest successful Clerk sign-ins</p></div>
            </div>
            <span className="rounded-full bg-muted px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Live activity</span>
          </div>
          <div className="divide-y divide-border/60 px-5 md:px-6">
            {!clerkActivity ? <EmptyAnalytics message="Clerk activity is temporarily unavailable." /> : recentUsers.length === 0 ? <EmptyAnalytics message="No staff member has signed in yet." /> : recentUsers.map((account) => <RecentSignIn key={account.id} account={account} />)}
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
          <div className="border-b border-border/70 px-5 py-5 md:px-6">
            <div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-300"><Smartphone className="size-4.5" /></div><div><h2 className="font-bold tracking-tight">Android adoption</h2><p className="mt-0.5 text-xs text-muted-foreground">Signed-in app registrations</p></div></div>
          </div>
          <div className="p-5 md:p-6">
            <div className="flex items-end justify-between gap-4"><div><p className="text-4xl font-black tracking-tight tabular-nums">{androidUserIds.size}</p><p className="mt-1 text-sm font-medium text-muted-foreground">users registered</p></div><div className="rounded-2xl bg-blue-500/[0.08] px-4 py-3 text-right"><p className="text-xl font-bold tabular-nums text-blue-700 dark:text-blue-300">{androidDevices.length}</p><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Devices</p></div></div>
            <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500" style={{ width: `${rows.length ? Math.min(100, Math.round((androidUserIds.size / rows.length) * 100)) : 0}%` }} /></div>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground"><span>{rows.length ? Math.round((androidUserIds.size / rows.length) * 100) : 0}% staff adoption</span><span>{rows.length - androidUserIds.size} without app</span></div>
            <p className="mt-5 rounded-xl bg-muted/40 px-3 py-2.5 text-[11px] leading-5 text-muted-foreground">Counts devices registered after a user signs into a SchoolDB Android app. Play Store download totals are managed separately in Google Play Console.</p>
          </div>
        </div>
      </section>

      {["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) && <StaffAccessHealth records={rows} />}

      <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card shadow-[0_20px_55px_-35px_rgba(15,23,42,0.35)]">
        <div className="flex flex-col gap-4 border-b border-border/70 bg-gradient-to-r from-card via-card to-indigo-500/[0.04] px-5 py-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-inset ring-indigo-500/10 dark:text-indigo-300">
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
    </div>
  );
}

function AnalyticsCard({
  icon: Icon,
  label,
  value,
  detail, tone = "indigo",
}: {
  icon: typeof UsersRound;
  label: string;
  value: number | string;
  detail: string;
  tone?: "indigo" | "emerald" | "amber" | "violet" | "blue";
}) {
  const tones = {
    indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
    emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
    violet: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
  };

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight text-foreground tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <div className={`flex size-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="size-4.5" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}

function RecentSignIn({ account }: { account: StaffUserRow & { lastSignInAt: number } }) {
  const initials = account.name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <div className="flex items-center gap-3 py-3.5"><div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-[11px] font-black text-indigo-700 dark:text-indigo-300">{initials || "U"}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{account.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{account.designation || roleLabel(account.role)}</p></div><div className="shrink-0 text-right"><p className="text-xs font-semibold">{formatSignIn(account.lastSignInAt)}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{account.androidRegistered ? "Android connected" : "Web account"}</p></div></div>;
}

function EmptyAnalytics({ message }: { message: string }) {
  return <div className="flex min-h-36 flex-col items-center justify-center py-8 text-center"><LogIn className="mb-3 size-7 text-muted-foreground/50" /><p className="text-sm font-medium text-muted-foreground">{message}</p></div>;
}

function formatSignIn(timestamp: number) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(timestamp);
}

function roleLabel(role: string) {
  return role.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function loadClerkActivity(clerkUserIds: string[]) {
  const activity = new Map<string, { lastSignInAt: number | null; lastActiveAt: number | null }>();
  if (clerkUserIds.length === 0) return activity;

  try {
    const client = await clerkClient();
    for (let offset = 0; offset < clerkUserIds.length; offset += 100) {
      const batch = clerkUserIds.slice(offset, offset + 100);
      const response = await client.users.getUserList({ userId: batch, limit: 100 });
      for (const user of response.data) activity.set(user.id, { lastSignInAt: user.lastSignInAt, lastActiveAt: user.lastActiveAt });
    }
    return activity;
  } catch (error) {
    console.error("Unable to load Clerk activity for user analytics", error);
    return null;
  }
}
