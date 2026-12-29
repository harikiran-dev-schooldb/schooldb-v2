import Link from "next/link";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import {
  Activity,
  ArchiveRestore,
  BellRing,
  CheckCircle2,
  Cloud,
  FileSpreadsheet,
  HardDrive,
  KeyRound,
  MessageCircleMore,
  ShieldCheck,
  TriangleAlert,
  UserX,
  Users,
} from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { getSystemHealthPageData } from "@/features/system-health/service";
import { getPrivateStorageStatus } from "@/lib/private-storage";

type CheckStatus = "ready" | "attention";

type ReadinessCheck = {
  name: string;
  detail: string;
  status: CheckStatus;
};

export const dynamic = "force-dynamic";

export default async function SystemHealthPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    schoolSlug,
  );
  const {
    academicYear,
    staffCount,
    studentCount,
    messageCounts,
    documentCounts,
    pushJobs,
    provisionJobs,
    unlinkedStudents,
    unlinkedTeachers,
    exportJobs,
  } = await getSystemHealthPageData(membership.schoolId);
  const queuedMessages =
    messageCounts.find((item) => item.status === "QUEUED")?._count._all ?? 0;
  const failedMessages =
    messageCounts.find((item) => item.status === "FAILED")?._count._all ?? 0;
  const pushJobCount = pushJobs.filter(j=>j.status!=="COMPLETED").reduce((n,j)=>n+j._count._all,0);
  const sendingMessages = messageCounts.find(j=>j.status==="SENDING")?._count._all??0;
  const count = (rows:{status:string;_count:{_all:number}}[],status:string)=>rows.find(j=>j.status===status)?._count._all??0;
  const canOpen = (route:string)=>isRouteAllowed(membership.school,route)&&isMemberRouteAllowed(membership,route);
  const storage = getPrivateStorageStatus();
  const whatsappConfigured = Boolean(
    process.env.META_PHONE_NUMBER_ID &&
      process.env.META_WA_TOKEN &&
      process.env.META_WA_ATTENDANCE_TEMPLATE &&
      process.env.META_WA_BIRTHDAY_TEMPLATE,
  );
  const trackingConfigured = Boolean(
    process.env.META_APP_SECRET && process.env.META_WA_WEBHOOK_VERIFY_TOKEN,
  );
  const authProductionReady = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_") &&
      process.env.CLERK_SECRET_KEY?.startsWith("sk_live_"),
  );
  const backupsConfirmed =
    process.env.SCHOOLDB_DATABASE_BACKUPS_CONFIRMED === "true";

  const checks: ReadinessCheck[] = [
    {
      name: "Database",
      detail: "Connected and responding",
      status: "ready",
    },
    {
      name: "Authentication",
      detail: authProductionReady
        ? "Clerk production keys are configured"
        : "Development keys are active; add Clerk production keys before launch",
      status: authProductionReady ? "ready" : "attention",
    },
    {
      name: "Private documents",
      detail: storage.blobConfigured
        ? "Private Vercel Blob storage is active"
        : "Local disk is active; connect Blob before production",
      status: storage.blobConfigured ? "ready" : "attention",
    },
    {
      name: "WhatsApp sending",
      detail: whatsappConfigured
        ? "Cloud API, absentee and birthday templates are configured"
        : "Complete the Meta Cloud API, absentee and birthday settings",
      status: whatsappConfigured ? "ready" : "attention",
    },
    {
      name: "Delivery tracking",
      detail: trackingConfigured
        ? "Signed webhook delivery updates are enabled"
        : "Add webhook secret and verification token",
      status: trackingConfigured ? "ready" : "attention",
    },
    {
      name: "Automatic alerts",
      detail:
        process.env.META_WA_AUTOMATION_ENABLED === "true"
          ? "Opted-in families receive birthday and absentee WhatsApp alerts"
          : "Automation is currently disabled",
      status:
        process.env.META_WA_AUTOMATION_ENABLED === "true"
          ? "ready"
          : "attention",
    },
    {
      name: "Database backups",
      detail: backupsConfirmed
        ? "Daily provider-managed backups confirmed"
        : "Enable daily backups with the PostgreSQL provider, then confirm",
      status: backupsConfirmed ? "ready" : "attention",
    },
    {
      name: "Scheduled job security",
      detail: process.env.CRON_SECRET
        ? "Scheduled jobs are protected"
        : "Add CRON_SECRET before deployment",
      status: process.env.CRON_SECRET ? "ready" : "attention",
    },
  ];
  const readyCount = checks.filter((check) => check.status === "ready").length;

  return (
    <PageContainer>
      <PageHeader
        title="System Health"
        description="A single view of deployment safety, data protection, storage and communication readiness."
      />

      <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card px-4 py-4 shadow-xs sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                Production readiness
              </p>
              <Badge
                variant={readyCount === checks.length ? "success" : "warning"}
                className="rounded-full text-[10px] tabular-nums"
              >
                {Math.round((readyCount / checks.length) * 100)}% ready
              </Badge>
            </div>
            <h2 className="mt-1 text-base font-bold tracking-tight text-foreground">
              {readyCount} of {checks.length} safeguards ready
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {checks.length - readyCount > 0
                ? `Resolve the ${checks.length - readyCount} amber item${checks.length - readyCount === 1 ? "" : "s"} below before opening SchoolDB to the full school.`
                : "All production safeguards are ready."}
            </p>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-brand-accent transition-all"
                style={{ width: `${Math.round((readyCount / checks.length) * 100)}%` }}
              />
            </div>
          </div>
          <div className="shrink-0 rounded-xl border border-border/80 bg-muted/20 px-4 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current academic year</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">{academicYear?.name || "Not set"}</p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Users} label="Active students" value={studentCount} />
        <MetricCard icon={ShieldCheck} label="Active staff access" value={staffCount} />
        <MetricCard icon={HardDrive} label="Private documents" value={documentCounts[0] + documentCounts[1]} />
        <MetricCard
          icon={MessageCircleMore}
          label="Messages needing attention"
          value={queuedMessages + sendingMessages + failedMessages + pushJobCount}
          tone={queuedMessages + sendingMessages + failedMessages + pushJobCount > 0 ? "warning" : "success"}
          note={`${queuedMessages} WA queued · ${sendingMessages} sending · ${failedMessages} failed · ${pushJobCount} push pending`}
        />
      </section>

      <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Activity className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-bold tracking-tight">School operations health</h2>
              <p className="text-xs text-muted-foreground">
                School-scoped queue totals across retained records, not a live provider connectivity test.
              </p>
            </div>
          </div>
        </div>
        <div className="grid gap-3.5 p-4 sm:p-5 lg:grid-cols-3">
          {[
            {
              title: "WhatsApp delivery",
              icon: MessageCircleMore,
              iconTone: "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20",
              rows: messageCounts,
              states: ["QUEUED", "SENDING", "SENT", "DELIVERED", "READ", "FAILED"],
              route: "whatsapp",
            },
            {
              title: "Device notifications",
              icon: BellRing,
              iconTone: "bg-brand-accent/12 text-brand-accent ring-brand-accent/20",
              rows: pushJobs,
              states: ["QUEUED", "PROCESSING", "COMPLETED", "FAILED"],
              route: "notification-inbox",
            },
            {
              title: "Report export jobs",
              icon: FileSpreadsheet,
              iconTone: "bg-brand-accent/12 text-brand-accent ring-brand-accent/20",
              rows: exportJobs,
              states: ["QUEUED", "PROCESSING", "READY", "FAILED", "EXPIRED"],
              route: "reports",
            },
            {
              title: "Clerk provisioning jobs",
              icon: KeyRound,
              iconTone: "bg-primary/10 text-primary ring-primary/15",
              rows: provisionJobs,
              states: ["PENDING", "RUNNING", "READY", "BLOCKED", "FAILED"],
              route: "bulk-operations/student-logins",
            },
          ].map((item) => {
            const Icon = item.icon;
            const issues = item.states
              .filter((state) => state === "FAILED" || state === "BLOCKED")
              .reduce((sum, state) => sum + count(item.rows, state), 0);
            return (
              <section
                key={item.title}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs transition-colors hover:border-primary/30"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ${item.iconTone}`}>
                        <Icon className="size-4" />
                      </span>
                      <h3 className="text-sm font-bold tracking-tight">{item.title}</h3>
                    </div>
                    <Badge variant={issues > 0 ? "destructive" : "success"} className="shrink-0 rounded-full text-[10px] tabular-nums">
                      {issues > 0 ? `${issues} issue${issues === 1 ? "" : "s"}` : "Clear"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {item.states.map((state) => {
                      const n = count(item.rows, state);
                      const isAlert = n > 0 && (state === "FAILED" || state === "BLOCKED");
                      return (
                        <div
                          key={state}
                          className={`rounded-xl border px-2.5 py-2 ${isAlert ? "border-rose-300/70 bg-rose-500/8 dark:border-rose-500/35" : "border-border/60 bg-muted/25"}`}
                        >
                          <p className={`text-sm font-black leading-tight tabular-nums ${isAlert ? "text-rose-700 dark:text-rose-300" : "text-foreground"}`}>
                            {n.toLocaleString("en-IN")}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {state.replaceAll("_", " ")}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {canOpen(item.route) && (
                  <div className="border-t border-border/60 pt-2.5">
                    <Link className="text-xs font-semibold text-primary hover:underline" href={`/${schoolSlug}/${item.route}`}>
                      Open workspace →
                    </Link>
                  </div>
                )}
              </section>
            );
          })}

          <section className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs transition-colors hover:border-primary/30">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 ring-1 ring-amber-500/20">
                    <UserX className="size-4" />
                  </span>
                  <h3 className="text-sm font-bold tracking-tight">Missing Clerk links</h3>
                </div>
                <Badge variant={unlinkedStudents + unlinkedTeachers > 0 ? "warning" : "success"} className="shrink-0 rounded-full text-[10px] tabular-nums">
                  {(unlinkedStudents + unlinkedTeachers).toLocaleString("en-IN")} total
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5">
                  <p className="text-lg font-black leading-tight tabular-nums text-foreground">
                    {unlinkedStudents.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Active students
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5">
                  <p className="text-lg font-black leading-tight tabular-nums text-foreground">
                    {unlinkedTeachers.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Active teachers
                  </p>
                </div>
              </div>
            </div>
            <p className="border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
              A missing link is not necessarily an error; profiles may not require login access.
            </p>
          </section>

          {(() => {
            const googleFlag = process.env.GOOGLE_SIGN_IN_ENABLED === "true";
            const googleClientId = Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID);
            const googleSecret = Boolean(process.env.GOOGLE_OAUTH_CLIENT_SECRET);
            const googleReady = googleFlag && googleClientId && googleSecret;
            return (
              <section className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs transition-colors hover:border-primary/30">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                        <ShieldCheck className="size-4" />
                      </span>
                      <h3 className="text-sm font-bold tracking-tight">Google Sign-In</h3>
                    </div>
                    <Badge variant={googleReady ? "success" : "warning"} className="shrink-0 rounded-full text-[10px]">
                      {googleReady ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    {[
                      ["Feature flag", googleFlag],
                      ["OAuth client ID", googleClientId],
                      ["OAuth client secret", googleSecret],
                    ].map(([label, ok]) => (
                      <div key={String(label)} className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 text-xs">
                        <span className="text-muted-foreground">{label}</span>
                        <span className={ok ? "font-semibold text-emerald-700 dark:text-emerald-300" : "font-semibold text-amber-700 dark:text-amber-300"}>
                          {ok ? "Set" : "Missing"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                  Server configuration only. Secrets are never displayed.
                </p>
              </section>
            );
          })()}
        </div>
      </section>

      <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
          <div>
            <h2 className="text-base font-bold tracking-tight">Launch checklist</h2>
            <p className="text-xs text-muted-foreground">
              Configuration values are checked without displaying any secret.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success" className="rounded-full tabular-nums text-[10px]">
              {readyCount} ready
            </Badge>
            {checks.length - readyCount > 0 && (
              <Badge variant="warning" className="rounded-full tabular-nums text-[10px]">
                {checks.length - readyCount} action needed
              </Badge>
            )}
          </div>
        </div>
        <div className="grid gap-2.5 p-4 sm:p-5 md:grid-cols-2">
          {checks.map((check) => {
            const isReady = check.status === "ready";
            return (
              <div
                key={check.name}
                className={`flex items-start gap-3 rounded-xl border border-l-4 px-3.5 py-3 transition-colors ${
                  isReady
                    ? "border-border/70 border-l-emerald-500 bg-card hover:border-emerald-300/80"
                    : "border-amber-200/80 border-l-amber-500 bg-amber-500/[0.04] dark:border-amber-500/25"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${
                    isReady
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                  }`}
                >
                  {isReady ? (
                    <CheckCircle2 className="size-4" />
                  ) : (
                    <TriangleAlert className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold leading-snug text-foreground">{check.name}</p>
                    <Badge variant={isReady ? "success" : "warning"} className="shrink-0 rounded-full text-[10px]">
                      {isReady ? "READY" : "ACTION NEEDED"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {check.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3.5 lg:grid-cols-2">
        <Card className="premium-card overflow-hidden rounded-2xl border-border/80">
          <CardHeader className="border-b border-border/60 pb-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent/12 text-brand-accent ring-1 ring-brand-accent/20">
                  <Cloud className="size-4" />
                </span>
                <div>
                  <CardTitle className="text-sm font-bold">Document storage</CardTitle>
                  <CardDescription className="text-xs">
                    Uploads remain private and permission-checked.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={storage.blobConfigured ? "success" : "warning"} className="rounded-full text-[10px]">
                {storage.blobConfigured ? "Cloud" : "Local"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xl font-black tracking-tight text-foreground">{storage.provider}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Existing local documents remain supported. New production uploads use private cloud storage automatically after the store is connected.
            </p>
          </CardContent>
        </Card>
        <Card className="premium-card overflow-hidden rounded-2xl border-border/80">
          <CardHeader className="border-b border-border/60 pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <ArchiveRestore className="size-4" />
              </span>
              <div>
                <CardTitle className="text-sm font-bold">Data protection</CardTitle>
                <CardDescription className="text-xs">
                  Snapshots complement provider-managed backups.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 p-4 sm:p-5">
            {[
              ["Daily backup", "Enable and retain it with the PostgreSQL host."],
              ["School snapshot", "Download a fresh copy after major imports or year-end changes."],
              ["Restore", "Restricted to a supervised operation to prevent accidental overwrites."],
            ].map(([title, body]) => (
              <div key={title} className="flex items-start gap-2 rounded-xl border border-border/60 bg-muted/15 px-3 py-2 text-xs">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <strong className="font-semibold text-foreground">{title}:</strong> {body}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </PageContainer>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  note,
  tone = "primary",
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  note?: string;
  tone?: "primary" | "success" | "warning";
}) {
  const iconTone =
    tone === "success"
      ? "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20"
      : tone === "warning"
        ? "bg-amber-500/12 text-amber-600 ring-amber-500/20"
        : "bg-primary/10 text-primary ring-primary/15";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs">
      <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ${iconTone}`}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-black leading-tight tracking-tight tabular-nums text-foreground">
          {value.toLocaleString("en-IN")}
        </p>
        <p className="truncate text-[11px] font-medium text-muted-foreground" title={note ? `${label} — ${note}` : label}>
          {label}
        </p>
      </div>
    </div>
  );
}
