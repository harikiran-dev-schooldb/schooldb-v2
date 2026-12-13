import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock3, HeartHandshake, ShieldCheck, UserRoundSearch } from "lucide-react";
import { requireTenant } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { canReviewStudentConcern } from "@/features/students/confidential-care-policy";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/EmptyState";

export const dynamic = "force-dynamic";
export default async function StudentCareQueue({ params, searchParams }: { params: Promise<{ schoolSlug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const actor = await requireTenant(schoolSlug);
  if (!canReviewStudentConcern(actor) || !hasModuleAccess(actor, "STUDENTS", "VIEW") || !isRouteAllowed(actor.school, "students") || !isMemberRouteAllowed(actor, "students")) notFound();
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page ?? "1", 10) || 1));
  const dateParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => dateParts.find(value => value.type === type)?.value;
  const today = new Date(`${part("year")}-${part("month")}-${part("day")}T00:00:00Z`);
  const data = await runSerializableTransaction(async tx => {
    const where = { schoolId: actor.schoolId, status: { in: ["OPEN", "FOLLOW_UP"] } };
    const [open, followUp, resolved, overdue, students, rows] = await Promise.all([
      tx.confidentialStudentConcern.count({ where: { schoolId: actor.schoolId, status: "OPEN" } }),
      tx.confidentialStudentConcern.count({ where: { schoolId: actor.schoolId, status: "FOLLOW_UP" } }),
      tx.confidentialStudentConcern.count({ where: { schoolId: actor.schoolId, status: "RESOLVED" } }),
      tx.confidentialStudentConcern.count({ where: { ...where, followUpDate: { lte: today } } }),
      tx.student.count({ where: { schoolId: actor.schoolId, confidentialConcerns: { some: where } } }),
      tx.confidentialStudentConcern.findMany({ where, orderBy: [{ followUpDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, select: { id: true, category: true, status: true, followUpDate: true, student: { select: { id: true, fullName: true, admissionNo: true } } } }),
    ]);
    await tx.confidentialStudentCareAudit.create({ data: { schoolId: actor.schoolId, actorUserId: actor.userId, actorName: [actor.user.firstName, actor.user.lastName].filter(Boolean).join(" ") || actor.designation || "School staff", actorRole: actor.role, action: "VIEW_QUEUE" } });
    return { open, followUp, resolved, overdue, students, rows };
  });
  const href = `/${schoolSlug}/students/care`;
  const metrics = [
    { label: "Students needing review", value: data.students, detail: "Unique students", icon: UserRoundSearch, tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
    { label: "Open concerns", value: data.open, detail: "Awaiting first action", icon: AlertTriangle, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
    { label: "Follow-up", value: data.followUp, detail: "Care plans active", icon: HeartHandshake, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
    { label: "Due or overdue", value: data.overdue, detail: "Needs attention now", icon: Clock3, tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
    { label: "Resolved concerns", value: data.resolved, detail: "Historical record", icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  ];
  return <PageContainer>
    <PageHeader eyebrow="Safeguarding workspace" title="Confidential Student Care" description="A private, human-reviewed follow-up queue for the designated Principal and authorized Super Admin." />
    <div className="space-y-5 print:hidden">
      <section className="premium-hero relative overflow-hidden rounded-3xl border border-primary/15 p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-4"><div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><ShieldCheck className="size-6" /></div><div><p className="section-label">Restricted review</p><h2 className="mt-1 text-xl font-black tracking-tight">Care decisions stay human and private</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">Review observed facts, record support provided, and schedule accountable follow-up. Nothing here creates a diagnosis or automated risk score.</p></div></div><Badge variant="warning" className="shrink-0">Audit logged</Badge></div>
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{metrics.map(({ label, value, detail, icon: Icon, tone }) => <article className="premium-card rounded-2xl border border-border/60 p-4 transition hover:-translate-y-0.5 hover:shadow-md" key={label}><div className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon className="size-5" /></div><p className="mt-4 text-2xl font-black tracking-tight">{value}</p><p className="mt-1 text-xs font-bold">{label}</p><p className="mt-1 text-[11px] text-muted-foreground">{detail}</p></article>)}</div>
      <section className="premium-card overflow-hidden rounded-3xl border border-border/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.05] to-transparent p-5 sm:p-6"><div><p className="section-label">Priority workspace</p><h2 className="mt-1 text-lg font-black tracking-tight">Open care queue</h2><p className="mt-1 text-xs text-muted-foreground">Sorted by follow-up date, then newest observation.</p></div><Badge variant="outline">Page {page}</Badge></div>
        <div className="space-y-3 p-4 sm:p-5">
          {data.rows.length === 0 ? <EmptyState icon={<HeartHandshake className="size-7" />} title="Care queue is clear" description="No open or follow-up concerns need review on this page." /> : data.rows.map(row => {
            const due = row.followUpDate ? row.followUpDate <= today : false;
            return <article key={row.id} className="group flex flex-col gap-4 rounded-2xl border border-border/70 bg-background p-4 transition hover:border-primary/25 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 font-black text-primary">{(row.student.fullName ?? "S").slice(0, 1).toUpperCase()}</div><div className="min-w-0"><p className="truncate font-bold">{row.student.fullName ?? "Student"}</p><p className="mt-0.5 text-xs text-muted-foreground">Admission {row.student.admissionNo}</p><div className="mt-2 flex flex-wrap gap-2"><Badge variant="outline">{row.category.replaceAll("_", " ")}</Badge><Badge variant={row.status === "OPEN" ? "warning" : "info"}>{row.status.replaceAll("_", " ")}</Badge>{row.followUpDate ? <Badge variant={due ? "destructive" : "secondary"}>{due ? "Due " : "Follow-up "}{row.followUpDate.toISOString().slice(0, 10)}</Badge> : <Badge variant="secondary">No date set</Badge>}</div></div></div><Button asChild variant="outline" className="shrink-0"><Link prefetch={false} href={`/${schoolSlug}/students/${row.student.id}?tab=care`}>Review Student 360<ArrowRight className="size-4" /></Link></Button></article>;
          })}
        </div>
        <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4" aria-label="Care queue pages"><p className="text-xs text-muted-foreground">Page {page} · {data.open + data.followUp} active records</p><div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="outline"><Link href={href + "?page=" + (page - 1)}><ArrowLeft className="size-4" />Previous</Link></Button>}{page * 20 < data.open + data.followUp && <Button asChild size="sm" variant="outline"><Link href={href + "?page=" + (page + 1)}>Next<ArrowRight className="size-4" /></Link></Button>}</div></nav>
      </section>
    </div>
  </PageContainer>;
}
