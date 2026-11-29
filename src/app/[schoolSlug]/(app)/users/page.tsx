import {
  Activity,
  ArrowUpRight,
  GraduationCap,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
  UserCog,
  UsersRound,
} from "lucide-react";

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

  const active = accounts.filter((account) => account.isActive).length;
  const administrators = accounts.filter((account) =>
    ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(account.role),
  ).length;
  const teachers = accounts.filter(
    (account) => account.role === "TEACHER",
  ).length;
  const disabled = accounts.length - active;
  const activeRate = accounts.length
    ? Math.round((active / accounts.length) * 100)
    : 0;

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
    };
  });

  return (
    <div className="schooldb-page-enter space-y-7 pb-12">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 px-5 py-6 text-white shadow-[0_24px_70px_-28px_rgba(15,23,42,0.8)] sm:px-7 sm:py-8 lg:px-9">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
        <div className="pointer-events-none absolute -right-24 -top-28 -z-10 size-80 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/4 -z-10 size-80 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200 backdrop-blur">
              <Sparkles className="size-3.5" />
              Identity & access
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-[-0.045em] sm:text-4xl">
              User accounts
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px]">
              Create staff identities, control workspace privileges, and keep
              every sign-in method healthy from one secure command centre.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur">
              <div className="relative flex size-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
                <Activity className="size-4" />
                <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Access health</p>
                <p className="mt-0.5 text-sm font-semibold text-white">{activeRate}% active</p>
              </div>
            </div>
            <div className="[&_button]:h-12 [&_button]:rounded-xl [&_button]:border-0 [&_button]:bg-white [&_button]:px-5 [&_button]:font-bold [&_button]:text-slate-950 [&_button]:shadow-lg [&_button]:shadow-black/20 [&_button:hover]:bg-indigo-50">
              <CreateStaffAccountButton
                canCreateAdministrators={actor.role === "SUPER_ADMIN"}
                admissionsOnly={isAdmissionsSupportWorkspace(actor.school)}
              />
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
          <HeroMetric icon={UsersRound} label="Total accounts" value={accounts.length} detail="Staff identities" />
          <HeroMetric icon={ShieldCheck} label="Active access" value={active} detail="Can sign in now" tone="emerald" />
          <HeroMetric icon={UserCog} label="Administrators" value={administrators} detail="Elevated access" tone="violet" />
          <HeroMetric icon={GraduationCap} label="Teachers" value={teachers} detail={disabled ? `${disabled} disabled overall` : "All accounts enabled"} tone="blue" />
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

function HeroMetric({
  icon: Icon,
  label,
  value,
  detail,
  tone = "indigo",
}: {
  icon: typeof UsersRound;
  label: string;
  value: number;
  detail: string;
  tone?: "indigo" | "emerald" | "violet" | "blue";
}) {
  const tones = {
    indigo: "bg-indigo-400/15 text-indigo-200",
    emerald: "bg-emerald-400/15 text-emerald-200",
    violet: "bg-violet-400/15 text-violet-200",
    blue: "bg-sky-400/15 text-sky-200",
  };

  return (
    <div className="group bg-slate-950/65 p-4 backdrop-blur transition-colors hover:bg-white/[0.06] sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight text-white tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{detail}</p>
        </div>
        <div className={`flex size-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="size-4.5" strokeWidth={2} />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1 text-[10px] font-semibold text-slate-500 transition-colors group-hover:text-slate-300">
        <LockKeyhole className="size-3" />
        Protected workspace
        <ArrowUpRight className="ml-auto size-3" />
      </div>
    </div>
  );
}
