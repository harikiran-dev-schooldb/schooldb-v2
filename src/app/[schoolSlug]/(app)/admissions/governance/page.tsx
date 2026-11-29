import Link from "next/link";
import { Clock3, ShieldCheck, ClipboardCheck, AlertTriangle } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { requireMembership } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import { ADMISSION_APPROVAL, canDecideApproval, isGovernanceAdmin } from "@/features/governance/policy";
import { saveGovernancePolicy, decideGovernanceRequest } from "@/features/governance/actions";

const control = "h-10 w-full rounded-xl border bg-background px-3 text-sm";
export default async function GovernancePage({ params, searchParams }: {
  params: Promise<{schoolSlug:string}>;
  searchParams: Promise<{status?:string;notice?:string;error?:string;page?:string}>;
}) {
  const {schoolSlug} = await params;
  const actor = await requireMembership(schoolSlug);
  if (!["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST"].includes(actor.role) || !isRouteAllowed(actor.school,"admissions") || !hasModuleAccess(actor,"ADMISSIONS","MANAGE")) notFound();
  const admin = isGovernanceAdmin(actor.role);
  const query = await searchParams;
  const status = ["PENDING","APPROVED","REJECTED","CANCELLED"].includes(query.status ?? "") ? query.status! : "PENDING";
  const page = Math.min(10000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const now = new Date();
  const scope = {schoolId:actor.schoolId,kind:ADMISSION_APPROVAL,...(admin ? {} : {makerUserId:actor.userId})};
  const where = {...scope,status};
  const [policy, requests, total, pending, overdue, approved, rejected, checkers] = await Promise.all([
    prisma.governancePolicy.findUnique({where:{schoolId_kind:{schoolId:actor.schoolId,kind:ADMISSION_APPROVAL}}}),
    prisma.governanceRequest.findMany({where, orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*25,take:25}),
    prisma.governanceRequest.count({where}),
    prisma.governanceRequest.count({where:{...scope,status:"PENDING"}}),
    prisma.governanceRequest.count({where:{...scope,status:"PENDING",dueAt:{lt:now}}}),
    prisma.governanceRequest.count({where:{...scope,status:"APPROVED"}}),
    prisma.governanceRequest.count({where:{...scope,status:"REJECTED"}}),
    admin ? prisma.membership.findMany({where:{schoolId:actor.schoolId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN"]}},select:{userId:true,designation:true,user:{select:{firstName:true,lastName:true}}},orderBy:{userId:"asc"}}) : Promise.resolve([]),
  ]);
  const save = saveGovernancePolicy.bind(null,schoolSlug);
  const decide = decideGovernanceRequest.bind(null,schoolSlug);
  const base = `/${schoolSlug}/admissions/governance`;
  const metrics = [{label:"Pending decisions",value:pending,icon:Clock3},{label:"Overdue",value:overdue,icon:AlertTriangle},{label:"Approved",value:approved,icon:ShieldCheck},{label:"Rejected",value:rejected,icon:ClipboardCheck}];
  return <PageContainer>
    <PageHeader title={admin?"Principal Governance Centre":"My Approval Requests"} description="Independent admission decisions · School-scoped approval history" />
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Maker–checker governance</p><h2 className="mt-1 text-xl font-bold">Approval inbox</h2></div><Badge variant={policy?.enabled?"success":"outline"}>{policy?.enabled?"Independent approval enabled":"Standard approval workflow"}</Badge></div>
      <p className="mt-3 text-sm text-muted-foreground">When enabled, staff use the normal Admissions approval action to submit a request. A different authorized administrator must approve it. Existing admissions remain unchanged.</p>
      <Link className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline" href={`/${schoolSlug}/admissions`}>Open applications →</Link>
    </div>
    {typeof query.error==="string" && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{query.error.slice(0,500)}</p>}
    {typeof query.notice==="string" && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{query.notice.slice(0,500)}</p>}
    <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({label,value,icon:Icon})=><div key={label} className="rounded-2xl border bg-card p-4"><Icon className="size-5 text-indigo-600"/><p className="mt-3 text-2xl font-black">{value}</p><p className="text-sm text-muted-foreground">{label}</p></div>)}</section>
    {admin && <form action={save} className="mt-6 space-y-4 rounded-2xl border bg-card p-5">
      <h2 className="font-bold">School approval policy · Admissions</h2>
      <label className="flex items-center gap-3 text-sm font-medium"><input name="enabled" type="checkbox" defaultChecked={policy?.enabled??false}/> Require independent approval</label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Checker<select name="checkerUserId" className={control} defaultValue={policy?.checkerUserId??""}><option value="">Any different school administrator</option>{checkers.map(item=><option key={item.userId} value={item.userId}>{[item.user.firstName,item.user.lastName].filter(Boolean).join(" ")||item.designation||"Administrator"}{item.designation?" · "+item.designation:""}</option>)}{policy?.checkerUserId&&!checkers.some(item=>item.userId===policy.checkerUserId)&&<option value={policy.checkerUserId}>Inactive checker (change required)</option>}</select></label>
        <label className="space-y-1 text-sm font-medium">Escalate after (hours)<Input name="dueHours" type="number" min={1} max={168} required defaultValue={policy?.dueHours??24}/></label>
      </div>
      <p className="text-xs text-muted-foreground">The maker cannot approve their own request. Resolve pending requests before changing policy. Choose a second active account to avoid blocked approvals.</p>
      <Button type="submit">Save policy</Button>
    </form>}
    <section className="mt-6 rounded-2xl border bg-card p-5">
      <h2 className="text-lg font-bold">Requests and decisions</h2>
      <div className="mt-3 flex flex-wrap gap-2">{["PENDING","APPROVED","REJECTED","CANCELLED"].map(item=><Button key={item} asChild size="sm" variant={status===item?"default":"outline"}><Link href={base+"?status="+item}>{item.charAt(0)+item.slice(1).toLowerCase()}</Link></Button>)}</div>
      <p className="mt-3 text-xs text-muted-foreground">{total} matching records · Page {page}</p>
      <div className="mt-3 divide-y">{requests.length===0&&<p className="py-10 text-center text-sm text-muted-foreground">No requests match this view.</p>}{requests.map(item=>{
        const canDecide=canDecideApproval({actorUserId:actor.userId,actorRole:actor.role,...item});
        const canCancel=item.status==="PENDING"&&(admin||item.makerUserId===actor.userId);
        return <article key={item.id} className="space-y-3 py-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{item.entityLabel}</p><p className="text-sm text-muted-foreground">Submitted by {item.makerName} · {formatSchoolDateTimeMedium(item.createdAt)} IST</p></div><Badge variant={item.status==="PENDING"&&item.dueAt<now?"destructive":"outline"}>{item.status==="PENDING"&&item.dueAt<now?"OVERDUE":item.status}</Badge></div>
          <p className="text-sm">Due {formatSchoolDateTimeMedium(item.dueAt)} IST</p>
          {item.requestNote&&<p className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 p-3 text-sm">{item.requestNote}</p>}
          {item.decisionName&&<p className="text-sm">Decision by {item.decisionName} · {item.decidedAt?formatSchoolDateTimeMedium(item.decidedAt):""} IST · {item.decisionNote}</p>}
          {item.status==="PENDING"&&(canDecide||canCancel)&&<form action={decide} className="space-y-2"><input type="hidden" name="id" value={item.id}/><Input name="note" placeholder="Decision reason (required)" required maxLength={500}/><div className="flex flex-wrap gap-2">{canDecide&&<><Button name="decision" value="APPROVED" type="submit">Approve</Button><Button name="decision" value="REJECTED" type="submit" variant="outline">Reject</Button></>}{canCancel&&<Button name="decision" value="CANCELLED" type="submit" variant="outline">Cancel request</Button>}</div></form>}
          {item.status==="PENDING"&&!canDecide&&!canCancel&&<p className="text-xs text-muted-foreground">Awaiting assigned checker.</p>}
        </article>;
      })}</div>
      <div className="mt-3 flex gap-2">{page>1&&<Button asChild variant="outline"><Link href={base+"?status="+status+"&page="+(page-1)}>Previous</Link></Button>}{page*25<total&&<Button asChild variant="outline"><Link href={base+"?status="+status+"&page="+(page+1)}>Next</Link></Button>}</div>
    </section>
  </PageContainer>;
}
