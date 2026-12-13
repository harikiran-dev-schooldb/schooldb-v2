import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenant } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { canReviewStudentConcern } from "@/features/students/confidential-care-policy";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";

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
  return <PageContainer>
    <PageHeader title="Confidential Student Care" description="Private review and follow-up queue for the designated Principal and authorized Super Admin." />
    <div className="space-y-4 print:hidden">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">{[["Students needing review", data.students], ["Open concerns", data.open], ["Follow-up", data.followUp], ["Due or overdue", data.overdue], ["Resolved concerns", data.resolved]].map(([label, count]) => <div className="premium-card rounded-xl p-4" key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold">{count}</p></div>)}</div>
      <section className="premium-card space-y-2 rounded-xl p-4"><h2 className="font-semibold">Open care queue</h2>
        {data.rows.length === 0 && <p className="text-sm text-muted-foreground">No open concerns on this page.</p>}
        {data.rows.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-medium">{row.student.fullName ?? "Student"} · {row.student.admissionNo}</p><p className="text-xs text-muted-foreground">{row.category} · {row.status} · {row.followUpDate ? "Due " + row.followUpDate.toISOString().slice(0, 10) : "No follow-up date"}</p></div><Button asChild variant="outline" size="sm"><Link prefetch={false} href={`/${schoolSlug}/students/${row.student.id}?tab=care`}>Review Student 360</Link></Button></div>)}
        <nav className="flex items-center gap-2" aria-label="Care queue pages">{page > 1 && <Button asChild size="sm" variant="outline"><Link href={href + "?page=" + (page - 1)}>Previous</Link></Button>}<span className="text-sm">Page {page}</span>{page * 20 < data.open + data.followUp && <Button asChild size="sm" variant="outline"><Link href={href + "?page=" + (page + 1)}>Next</Link></Button>}</nav>
      </section>
      <p className="text-xs text-muted-foreground">Concern records are staff observations, not diagnoses or automatic student risk scores.</p>
    </div>
  </PageContainer>;
}
