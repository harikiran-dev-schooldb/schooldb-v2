import Link from "next/link";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import {
  Activity,
  ArchiveRestore,
  CheckCircle2,
  Cloud,
  HardDrive,
  MessageCircleMore,
  ShieldCheck,
  TriangleAlert,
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
import { prisma } from "@/lib/prisma";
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
  const [academicYear, staffCount, studentCount, messageCounts, documentCounts, pushJobs, provisionJobs, unlinkedStudents, unlinkedTeachers, exportJobs] =
    await Promise.all([
      prisma.academicYear.findFirst({
        where: { schoolId: membership.schoolId, active: true },
        orderBy: { startDate: "desc" },
        select: { name: true },
      }),
      prisma.membership.count({
        where: { schoolId: membership.schoolId, isActive: true },
      }),
      prisma.student.count({
        where: { schoolId: membership.schoolId, status: "ACTIVE" },
      }),
      prisma.whatsappRecipient.groupBy({
        by: ["status"],
        where: {
          schoolId: membership.schoolId,
          status: { in: ["QUEUED", "SENDING", "FAILED", "SENT", "DELIVERED", "READ"] },
        },
        _count: { _all: true },
      }),
      Promise.all([
        prisma.studentDocument.count({
          where: { schoolId: membership.schoolId },
        }),
        prisma.admissionDocument.count({
          where: { schoolId: membership.schoolId },
        }),
      ]),
      prisma.pushDeliveryJob.groupBy({by:["status"],where:{schoolId:membership.schoolId},_count:{_all:true}}),
      prisma.accountProvisionJob.groupBy({by:["status"],where:{schoolId:membership.schoolId},_count:{_all:true}}),
      prisma.student.count({where:{schoolId:membership.schoolId,status:"ACTIVE",clerkId:null}}),
      prisma.teacher.count({where:{schoolId:membership.schoolId,active:true,clerkId:null}}),
      prisma.reportExportJob.groupBy({by:["status"],where:{schoolId:membership.schoolId},_count:{_all:true}}),
    ]);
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

      <section className="rounded-2xl border border-border bg-card px-5 py-4 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
              Production readiness
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
              {readyCount} of {checks.length} safeguards ready
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Resolve every amber item before opening SchoolDB to the full school.
            </p>
          </div>
          <div className="shrink-0 rounded-xl border border-border/80 bg-muted/40 px-4 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current academic year</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">{academicYear?.name || "Not set"}</p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Users} label="Active students" value={studentCount} />
        <MetricCard icon={ShieldCheck} label="Active staff access" value={staffCount} />
        <MetricCard icon={HardDrive} label="Private documents" value={documentCounts[0] + documentCounts[1]} />
        <MetricCard
          icon={MessageCircleMore}
          label="Messages needing attention"
          value={queuedMessages + sendingMessages + failedMessages + pushJobCount}
          note={`${queuedMessages} WhatsApp queued · ${sendingMessages} sending · ${failedMessages} failed · ${pushJobCount} push pending or failed`}
        />
      </section>

      <Card>
        <CardHeader><CardTitle>School operations health</CardTitle><CardDescription>School-scoped queue totals across retained records, not a live provider connectivity test.</CardDescription></CardHeader>
        <CardContent className="grid gap-3 lg:grid-cols-3">
          {[
            {title:"WhatsApp delivery",rows:messageCounts,states:["QUEUED","SENDING","SENT","DELIVERED","READ","FAILED"],route:"whatsapp"},
            {title:"Device notifications",rows:pushJobs,states:["QUEUED","PROCESSING","COMPLETED","FAILED"],route:"notification-inbox"},
            {title:"Report export jobs",rows:exportJobs,states:["QUEUED","PROCESSING","READY","FAILED","EXPIRED"],route:"reports"},
            {title:"Clerk provisioning jobs",rows:provisionJobs,states:["PENDING","RUNNING","READY","BLOCKED","FAILED"],route:"bulk-operations/student-logins"},
          ].map(item=><section key={item.title} className="space-y-3 rounded-2xl border p-4"><h3 className="font-bold">{item.title}</h3>{item.states.map(state=><div key={state} className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{state.replaceAll("_"," ")}</span><strong className={state==="FAILED"||state==="BLOCKED"?"text-destructive":""}>{count(item.rows,state)}</strong></div>)}{canOpen(item.route)&&<Link className="text-sm font-semibold text-primary underline" href={`/${schoolSlug}/${item.route}`}>Open workspace</Link>}</section>)}
          <section className="space-y-3 rounded-2xl border p-4"><h3 className="font-bold">Missing Clerk links</h3><p className="text-sm">Active students: <strong>{unlinkedStudents}</strong></p><p className="text-sm">Active teachers: <strong>{unlinkedTeachers}</strong></p><p className="text-xs text-muted-foreground">A missing link is not necessarily an error; a profile may not require access. Linked IDs do not prove live Clerk account health.</p></section>
          <section className="space-y-3 rounded-2xl border p-4"><h3 className="font-bold">Google Sign-In</h3><p className="text-sm">{process.env.GOOGLE_SIGN_IN_ENABLED==="true"&&process.env.GOOGLE_OAUTH_CLIENT_ID&&process.env.GOOGLE_OAUTH_CLIENT_SECRET?"Enabled and credentials present":"Disabled or credentials missing"}</p><p className="text-xs text-muted-foreground">Server configuration only. Secrets are never displayed. Live OAuth success requires an actual sign-in test.</p></section>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Launch checklist</CardTitle>
          <CardDescription>
            Configuration values are checked without displaying any secret.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {checks.map((check) => (
            <div
              key={check.name}
              className="flex items-start gap-3 rounded-2xl border bg-muted/20 p-4"
            >
              {check.status === "ready" ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              ) : (
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold">{check.name}</p>
                  <Badge variant={check.status === "ready" ? "success" : "warning"}>
                    {check.status === "ready" ? "READY" : "ACTION NEEDED"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {check.detail}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud className="size-5 text-primary" /> Document storage
            </CardTitle>
            <CardDescription>
              Uploads remain private and are served only after SchoolDB permission checks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{storage.provider}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Existing local documents remain supported. New production uploads use private cloud storage automatically after the store is connected.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArchiveRestore className="size-5 text-primary" /> Data protection
            </CardTitle>
            <CardDescription>
              The snapshot is useful for school records; provider backups remain the disaster-recovery copy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p><strong className="text-foreground">Daily backup:</strong> enable and retain it with the PostgreSQL host.</p>
            <p><strong className="text-foreground">School snapshot:</strong> download a fresh copy after major imports or year-end changes.</p>
            <p><strong className="text-foreground">Restore:</strong> intentionally restricted to a supervised operation to prevent accidental overwrites.</p>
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
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 pt-6">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value.toLocaleString("en-IN")}</p>
          <p className="text-xs font-semibold text-muted-foreground">{label}</p>
          {note && <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
