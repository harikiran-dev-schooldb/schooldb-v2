import { prisma } from "@/lib/prisma";
import { SupportTicketType } from "@/generated/prisma/enums";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { parseSupportAutomation } from "@/lib/support-automation";
import { saveSupportAutomation } from "./automation-actions";
import { Button } from "@/components/ui/button";
export async function SupportAutomationPanel({schoolId,schoolSlug}:{schoolId:string;schoolSlug:string}){
 const [school,members]=await Promise.all([prisma.school.findUnique({where:{id:schoolId},select:{supportAutomation:true}}),prisma.membership.findMany({where:{schoolId,isActive:true,role:{notIn:["PARENT","STUDENT"]}},select:{userId:true,role:true,customPermissionsEnabled:true,permissions:true,user:{select:{firstName:true,lastName:true}}}})]);
 const managers=members.filter(m=>hasModuleAccess(m,"SUPPORT","MANAGE"));
 const policy=parseSupportAutomation(school?.supportAutomation);
 return <details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Support routing & escalation settings</summary><form action={saveSupportAutomation.bind(null,schoolSlug)} className="mt-4 space-y-3"><p className="text-sm text-muted-foreground">Route new tickets only to existing authorized support managers. Existing tickets remain unchanged.</p><div className="grid gap-2 sm:grid-cols-2">{Object.values(SupportTicketType).map(type=><label key={type} className="space-y-1 text-sm">{type.replaceAll("_"," ")}<select name={"assign-"+type} defaultValue={policy.assignments[type]??""} className="h-10 w-full rounded-lg border bg-background px-2"><option value="">Manual assignment</option>{managers.map(m=><option key={m.userId} value={m.userId}>{[m.user.firstName,m.user.lastName].filter(Boolean).join(" ")||m.role}</option>)}</select></label>)}</div><label className="flex gap-2 text-sm"><input type="checkbox" name="escalationEnabled" defaultChecked={policy.escalationEnabled}/> Send overdue SLA alerts to existing support administrators</label><label className="block text-sm">Additional grace period (hours)<input type="number" name="escalationGraceHours" min={0} max={168} required defaultValue={policy.escalationGraceHours} className="ml-2 w-24 rounded-lg border bg-background p-2"/></label><Button type="submit">Save routing policy</Button></form></details>;
}
