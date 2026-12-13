import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy-core";
import { CancelledAdmissionsRegister } from "./CancelledAdmissionsRegister";
import { notFound } from "next/navigation";
import { finalApprovalError } from "./approval-policy";
import { AdmissionMeritPanel } from "./AdmissionMeritPanel";
import { isRouteAllowed,usesStrictModuleAccess } from "@/lib/route-access";
import {
  ArrowUpRight,
  ClipboardList,
  Clock3,
  FileText,
  GraduationCap,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import Link from "next/link";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readUndertaking } from "@/features/admissions/undertaking-policy";
import { DocumentVerification } from "@/features/admissions/AdmissionLifecycleControls";
import { documentsReady, usableFeePlan } from "@/features/admissions/lifecycle-policy";
import { AdmissionReviewActions } from "@/features/admissions/AdmissionReviewActions";
import { AdmissionDetails, AdmissionSelect } from "@/features/admissions/AdmissionWorkspaceUI";
import { StageEditor, ContactTaskForm } from "@/features/admissions/AdmissionIntakeControls";
import { requireRole } from "@/lib/auth";
import { formatSchoolDateTime } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { admissionReviewWhere } from "./review-queue";
import { reviewQueueFilter, scorePercent } from "./review-queue-policy";

const statuses = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "WAITLISTED",
  "REJECTED",
  "CONVERTED",
] as const;
type AdmissionStatus = (typeof statuses)[number];

export type AdmissionsPageProps = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    view?: string;
    search?: string;
    status?: string;
    classId?: string;
    page?: string;
    review?: string;
    attention?: string;
    year?: string;
  }>;
};

export async function AdmissionsRegister({ params, searchParams, reviewRoute = false }: AdmissionsPageProps & { reviewRoute?: boolean }) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const attention = reviewQueueFilter(query.attention);
  const reviewMode = reviewRoute || query.review === "1";
  const registerHref = `/${schoolSlug}/admissions${reviewRoute ? "/reviews" : ""}`;
  const resetHref = registerHref + (!reviewRoute && reviewMode ? "?review=1" : "");
  const actor = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"],
    schoolSlug,
  );
  const canManageAdmissions = hasModuleAccess(actor, "ADMISSIONS", "MANAGE");
  const status = statuses.includes(query.status as AdmissionStatus)
    ? (query.status as AdmissionStatus)
    : undefined;
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page || "1", 10) || 1));
  const cancellationAdmin = ["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role) && hasModuleAccess(actor,"ADMISSIONS","VIEW") && isRouteAllowed(actor.school,"admissions");
  if (query.view === "cancelled" && !reviewMode) {
    if (!cancellationAdmin) notFound();
    return <CancelledAdmissionsRegister schoolId={actor.schoolId} schoolSlug={schoolSlug} page={page} canSettle={canManageSchoolPrivacy(actor) && hasModuleAccess(actor,"ADMISSIONS","MANAGE") && hasModuleAccess(actor,"FEES","MANAGE") && isRouteAllowed(actor.school,"fees/payments")} canViewFees={hasModuleAccess(actor,"FEES","VIEW") && isRouteAllowed(actor.school,"fees/payments")} canViewStudents={hasModuleAccess(actor,"STUDENTS","VIEW") && isRouteAllowed(actor.school,"students")} />;
  }
  const pageSize = 20;
  const years = await prisma.academicYear.findMany({where:{schoolId:actor.schoolId,admissionsEnabled:true},orderBy:{startDate:"desc"},select:{id:true,name:true}});
  const yearId=years.find(y=>y.id===query.year)?.id??years[0]?.id??"";
  const where = {
    schoolId: actor.schoolId,
    academicYearId: yearId,
    ...(status ? { status } : reviewMode && !attention ? {status:{in:["SUBMITTED","UNDER_REVIEW","WAITLISTED"] as AdmissionStatus[]}} : {}),
    ...(attention ? { AND: [admissionReviewWhere(attention, new Date())] } : {}),
    ...(query.classId ? { applyingClassId: query.classId } : {}),
    ...(query.search
      ? {
          OR: [
            {
              applicationNo: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
            {
              studentName: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
            { fatherPhone: { contains: query.search } },
            { motherPhone: { contains: query.search } },
            { guardianPhone: { contains: query.search } },
          ],
        }
      : {}),
  };

  const [applications, total, classes, statusCounts, admissionSetting] =
    await Promise.all([
      prisma.admissionApplication.findMany({
        where,
        orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          academicYear: { select: { name: true } },
          applyingClass: {
            select: {
              name: true,
              sections: {
                where: { active: true },
                orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
                select: { id: true, name: true },
              },
            },
          },
          preferredSection: { select: { name: true } },
          student: { select: { id: true, admissionNo: true, clerkId: true } },
          history: { orderBy: { createdAt: "desc" }, take: 3 },
          documents: {
            orderBy: { createdAt: "desc" },
            select: { id: true, type: true, originalName: true, reviewStatus:true, reviewNote:true },
          },
        },
      }),
      prisma.admissionApplication.count({ where }),
      prisma.class.findMany({
        where: { schoolId: actor.schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
      prisma.admissionApplication.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      prisma.schoolAdmissionSetting.upsert({
        where: { schoolId: actor.schoolId },
        create: { schoolId: actor.schoolId },
        update: {},
      }),
    ]);
  const staff = canManageAdmissions ? await prisma.membership.findMany({ where: { schoolId: actor.schoolId, isActive: true, role: { in: ["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST","TEACHER"] } }, include: { user: { select: { firstName: true, lastName: true } } } }) : [];
  const members = staff.map(member => ({ id: member.id, name: [member.user.firstName,member.user.lastName].filter(Boolean).join(" ") || member.designation || "School staff", contact: member.role !== "TEACHER" }));
  const admin = ["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role);
  const feePlans=admin&&yearId&&(!usesStrictModuleAccess(actor.school)||isRouteAllowed(actor.school,"fees/plans"))?await prisma.feePlan.findMany({where:{schoolId:actor.schoolId,academicYearId:yearId,active:true},select:{id:true,name:true,appliesToAllClasses:true,classes:{select:{classId:true}},items:{select:{installments:{select:{id:true}}}}}}):[];
  const counts = Object.fromEntries(
    statusCounts.map((item) => [item.status, item._count._all]),
  );
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <PageContainer>
      <PageHeader
        title={reviewMode ? "Entrance & Interviews" : "Online Admissions"}
        description={reviewMode ? "Manage entrance assessments, interview schedules, document verification and admission decisions." : "Review applications, record decisions, and convert approved applicants into enrolled students."}
        actions={
          <Button asChild>
            <Link href={`/${schoolSlug}/apply`} target="_blank">
              Open public form <ArrowUpRight />
            </Link>
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions${reviewMode ? "" : "/reviews"}`}>{reviewMode ? "Application register" : "Entrance & Interviews"}</Link></Button><Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions/intake`}>Enquiries &amp; follow-ups</Link></Button><Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions/fees`}>Fee Structure</Link></Button>{cancellationAdmin && <Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions?view=cancelled`}>Cancelled Admissions</Link></Button>}</div>
      <section className="premium-hero p-6 md:p-8">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.22em] text-primary uppercase">
              {reviewMode ? "Admission review workspace" : "Admissions command centre"}
            </p>
            <h2 className="mt-2 text-2xl font-black">
              {reviewMode ? "Entrance assessments & interview decisions" : "From application to enrollment"}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {reviewMode ? "Track assessment and interview stages, check documents and record decisions in one review queue." : "Every decision has a history. Approved records become students without retyping family or contact details."}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/70 bg-card p-4 shadow-sm">
            <ShieldCheck className="size-7 text-emerald-600 dark:text-emerald-300" />
            <div>
              <p className="text-xs text-muted-foreground">Secure intake</p>
              <p className="font-bold">Duplicate checks enabled</p>
            </div>
          </div>
        </div>
      </section>
      {admin&&<section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={ClipboardList}
          label="Total applications"
          value={Object.values(counts).reduce((sum, value) => sum + value, 0)}
          tone="indigo"
        />
        <Stat
          icon={Clock3}
          label="Awaiting review"
          value={(counts.SUBMITTED || 0) + (counts.UNDER_REVIEW || 0)}
          tone="amber"
        />
        <Stat
          icon={UserCheck}
          label="Approved"
          value={counts.APPROVED || 0}
          tone="emerald"
        />
        <Stat
          icon={GraduationCap}
          label="Converted"
          value={counts.CONVERTED || 0}
          tone="violet"
        />
      </section>}
      {reviewMode && <div className="flex flex-wrap gap-2" aria-label="Review queues">
        {[["","All review cases"],["entrance-today","Entrance today"],["interview-today","Interviews today"],["documents","Documents pending"],["stalled","Stalled"],["approved","Approved, not enrolled"],["waitlisted","Waitlist"]].map(([value,title])=><Button key={value} asChild size="sm" variant={(attention??"")===value?"default":"outline"}><Link href={registerHref+"?"+new URLSearchParams({year:yearId,...(!reviewRoute?{review:"1"}:{}),...(value?{attention:value}:{}),...(query.classId?{classId:query.classId}:{})}).toString()}>{title}</Link></Button>)}
      </div>}
      <form action={registerHref} className="premium-card grid gap-3 rounded-2xl p-4 md:grid-cols-2 xl:grid-cols-[minmax(160px,1fr)_repeat(3,minmax(130px,180px))_auto]">
        {!reviewRoute && reviewMode && <input type="hidden" name="review" value="1"/>}
        {attention && <input type="hidden" name="attention" value={attention}/>}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={query.search}
            placeholder="Search name, number or mobile"
            className="h-11 rounded-xl pl-9"
          />
        </div>
        <AdmissionSelect key={yearId||"no-year"} name="year" label="Academic year" defaultValue={yearId} options={years}/>
        <AdmissionSelect key={query.status||"all-statuses"} name="status" label="Status" defaultValue={query.status||""} options={[{id:"",name:"All statuses"},...statuses.map(item=>({id:item,name:label(item)}))]}/>
        <AdmissionSelect key={query.classId||"all-classes"} name="classId" label="Class" defaultValue={query.classId||""} options={[{id:"",name:"All classes"},...classes]}/>
        <div className="flex flex-wrap gap-2"><Button type="submit" className="h-11 rounded-xl">Apply filters</Button><Button asChild variant="outline" className="h-11"><Link href={resetHref}>Reset</Link></Button></div>
      </form>
      {reviewMode && attention==="waitlisted" && <AdmissionMeritPanel schoolId={actor.schoolId} schoolSlug={schoolSlug} yearId={yearId} classId={classes.find(c=>c.id===query.classId)?.id} />}
      <section className="space-y-4">
        {applications.length === 0 && (
          <div className="rounded-3xl border border-dashed bg-card p-12 text-center">
            <ClipboardList className="mx-auto size-9 text-muted-foreground" />
            <h2 className="mt-4 font-bold">No applications found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Share the public admission form or change the current filters.
            </p>
          </div>
        )}
        {applications.map((item) => (
          <article
            key={item.id}
            className="premium-card overflow-hidden rounded-3xl"
          >
            <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-start">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-lg font-black text-indigo-700 dark:text-indigo-300">
                {item.studentName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black">{item.studentName}</h2>
                  {item.ageUndertaking&&<Badge variant="warning" className="dark:text-foreground">Age undertaking</Badge>}
                  <Badge variant={badgeVariant(item.status)}>
                    {label(item.status)}
                  </Badge>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                  >
                    <Link
                      href={`/${schoolSlug}/admissions/${item.id}/print`}
                      target="_blank"
                    >
                      <Printer className="size-3.5" />
                      Print / PDF
                    </Link>
                  </Button>
                  {(item.status==="APPROVED"||item.status==="CONVERTED")&&<Button asChild variant="outline" size="sm"><Link href={`/${schoolSlug}/admissions/${item.id}/print?offer=1`} target="_blank">Admission letter</Link></Button>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.applicationNo} · {item.academicYear.name} · Applying for{" "}
                  {item.applyingClass.name}
                  {item.preferredSection
                    ? ` / ${item.preferredSection.name}`
                    : ""}
                </p>
                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <Info
                    label="Date of birth"
                    value={item.dob.toLocaleDateString("en-IN")}
                  />
                  <Info
                    label="Parent / guardian"
                    value={
                      item.fatherName ||
                      item.motherName ||
                      item.guardianName ||
                      "Not provided"
                    }
                  />
                  <Info
                    label="Contact"
                    value={
                      item.fatherPhone ||
                      item.motherPhone ||
                      item.guardianPhone ||
                      "Not provided"
                    }
                  />
                  <Info
                    label="Submitted"
                    value={formatSchoolDateTime(item.submittedAt)}
                  />
                </div>
                {item.address && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Address:
                    </span>{" "}
                    {item.address}
                    {item.city ? `, ${item.city}` : ""}
                  </p>
                )}
                {item.medicalConditions && (
                  <p className="mt-2 rounded-xl bg-amber-500/10 p-3 text-sm text-foreground">
                    <span className="font-bold">Health note:</span>{" "}
                    {item.medicalConditions}
                  </p>
                )}
                {item.documents.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {item.documents.map((document) => (
                      <Button
                        key={document.id}
                        asChild
                        variant="outline"
                        size="sm"
                      >
                        <a
                          href={`/api/v1/admissions/${item.id}/documents/${document.id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <FileText className="size-3.5" />
                          {label(document.type)}
                        </a>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="border-t border-border/60 bg-muted/20 p-4 sm:p-5">
              <div className="mb-3 grid gap-2 text-sm sm:grid-cols-2"><p>Entrance: <strong>{label(item.entranceStage)}</strong>{item.entranceScore!==null&&item.entranceMaxScore!==null&&<span className="ml-2 text-muted-foreground">· {item.entranceScore}/{item.entranceMaxScore} ({scorePercent(item.entranceScore,item.entranceMaxScore)}%)</span>}</p><p>Interview: <strong>{label(item.interviewStage)}</strong>{item.interviewScore!==null&&item.interviewMaxScore!==null&&<span className="ml-2 text-muted-foreground">· {item.interviewScore}/{item.interviewMaxScore} ({scorePercent(item.interviewScore,item.interviewMaxScore)}%)</span>}</p></div>
              <AdmissionDetails title={item.studentName} description={item.applicationNo+" · Review stages and application actions"} label={canManageAdmissions?"Manage application":"View details"}>
              {(()=>{const u=readUndertaking(item.ageUndertaking);return u?<section className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><h3 className="font-bold">Recorded parent undertaking</h3><p>Applied: {u.appliedClassName} · Eligible: {u.eligibleClasses.join(", ")||"No matching rule"}</p><p>Signed by {u.signedBy} on {u.signedDate} · Reference: {u.reference}</p><p>Authorized by {u.approvedByName} · {u.reason}</p><p className="text-xs text-muted-foreground">Age rule snapshot: {u.completedMonths} completed months; allowed {u.minMonths}–{u.maxMonths} months as on {u.cutoff}.</p></section>:null;})()}
              <DocumentVerification key={item.id+":"+item.updatedAt.toISOString()} id={item.id} required={item.documentReviewRequired} documents={item.documents} editable={admin&&["DRAFT","SUBMITTED","UNDER_REVIEW","WAITLISTED"].includes(item.status)}/>
              {canManageAdmissions && ["DRAFT","SUBMITTED","UNDER_REVIEW","WAITLISTED"].includes(item.status) && <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <StageEditor key={item.id+":entrance:"+item.updatedAt.toISOString()} id={item.id} stage="ENTRANCE" status={item.entranceStage} at={item.entranceAt?.toISOString() ?? null} memberId={item.entranceMemberId} score={item.entranceScore} maxScore={item.entranceMaxScore} evaluation={item.entranceEvaluation} members={members} admin={admin}/>
                <StageEditor key={item.id+":interview:"+item.updatedAt.toISOString()} id={item.id} stage="INTERVIEW" status={item.interviewStage} at={item.interviewAt?.toISOString() ?? null} memberId={item.interviewMemberId} score={item.interviewScore} maxScore={item.interviewMaxScore} evaluation={item.interviewEvaluation} members={members} admin={admin}/>
              </div>}
              {canManageAdmissions && item.status !== "CONVERTED" && <div className="mb-3"><ContactTaskForm target="APPLICATION" id={item.id} members={members}/></div>}
              {item.status==="CONVERTED"&&<div className="mb-3 grid gap-2 rounded-xl border bg-card p-3 text-sm sm:grid-cols-2"><p>Student: <strong>{item.student?.admissionNo??"Record unavailable"}</strong></p><p>Login access: <Badge variant={item.student?.clerkId?"success":"outline"}>{item.student?.clerkId?"Clerk linked":"Awaiting provisioning"}</Badge></p></div>}
              {canManageAdmissions && (
                <AdmissionReviewActions
                  id={item.id}
                  status={item.status}
                  admin={admin}
                  approvalBlocked={Boolean(finalApprovalError(admissionSetting.adminFinalApproval,admissionSetting.reviewBeforeApproval,actor.role,item.status))}
                  ageException={Boolean(item.ageUndertaking)}
                  docsReady={documentsReady(item.documentReviewRequired,item.documents)}
                  feePlans={feePlans.filter(p=>usableFeePlan(p)&&(p.appliesToAllClasses||p.classes.some(c=>c.classId===item.applyingClassId))).map(p=>({id:p.id,name:p.name}))}
                  sections={item.applyingClass.sections}
                  automaticNumbering={admissionSetting.automaticNumbering}
                  nextAdmissionNo={`${admissionSetting.admissionPrefix}${String(admissionSetting.nextNumber).padStart(admissionSetting.numberPadding, "0")}`}
                />
              )}
              {item.history.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                    Recent history
                  </p>
                  <div className="mt-2 space-y-1">
                    {item.history.map((entry) => (
                      <p
                        key={entry.id}
                        className="text-xs text-muted-foreground"
                      >
                        {formatSchoolDateTime(entry.createdAt)} ·{" "}
                        {label(entry.toStatus)} · {entry.changedBy}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </p>
                    ))}
                  </div>
                </div>
              )}
              </AdmissionDetails>
            </div>
          </article>
        ))}
      </section>
      {pages > 1 && (
        <nav className="premium-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm">
          <p>
            Page {page} of {pages} · {total} results
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref({...query,year:yearId,review:!reviewRoute && reviewMode ? "1" : undefined}, page - 1)}>Previous</Link>
              </Button>
            )}
            {page < pages && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref({...query,year:yearId,review:!reviewRoute && reviewMode ? "1" : undefined}, page + 1)}>Next</Link>
              </Button>
            )}
          </div>
        </nav>
      )}
    </PageContainer>
  );
}

function label(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function badgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" | "success" {
  if (status === "CONVERTED" || status === "APPROVED") return "success";
  if (status === "REJECTED") return "destructive";
  if (status === "WAITLISTED") return "secondary";
  return "outline";
}
function Info({ label: title, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}
function Stat({
  icon: Icon,
  label: title,
  value,
  tone,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
  tone: "indigo" | "amber" | "emerald" | "violet";
}) {
  const styles = {
    indigo: "bg-primary/10 text-primary",
    amber: "bg-amber-50 text-amber-700 dark:text-amber-300",
    emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  };
  return (
    <div className="premium-card rounded-2xl p-5">
      <div
        className={`flex size-10 items-center justify-center rounded-xl ${styles[tone]}`}
      >
        <Icon className="size-5" />
      </div>
      <p className="mt-4 text-3xl font-black">{value}</p>
      <p className="text-sm text-muted-foreground">{title}</p>
    </div>
  );
}
function pageHref(
  query: { search?: string; status?: string; classId?: string; review?: string; year?: string; attention?: string },
  page: number,
) {
  const params = new URLSearchParams();
  if (query.year) params.set("year", query.year);
  if (query.review) params.set("review", query.review);
  if (query.attention) params.set("attention", query.attention);
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  if (query.classId) params.set("classId", query.classId);
  params.set("page", String(page));
  return `?${params.toString()}`;
}
