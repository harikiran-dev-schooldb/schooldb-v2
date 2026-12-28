import { prisma } from "@/lib/prisma";
import { SupportTicketType } from "@/generated/prisma/enums";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { parseSupportAutomation } from "@/lib/support-automation";
import { saveSupportAutomation } from "./automation-actions";
import { FormSelect } from "@/components/common/forms/FormSelect";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export async function SupportAutomationPanel({schoolId,schoolSlug}:{schoolId:string;schoolSlug:string}){
 const [school,members]=await Promise.all([prisma.school.findUnique({where:{id:schoolId},select:{supportAutomation:true}}),prisma.membership.findMany({where:{schoolId,isActive:true,role:{notIn:["PARENT","STUDENT"]}},select:{userId:true,role:true,customPermissionsEnabled:true,permissions:true,user:{select:{firstName:true,lastName:true}}}})]);
 const managers=members.filter(m=>hasModuleAccess(m,"SUPPORT","MANAGE"));
 const policy=parseSupportAutomation(school?.supportAutomation);
 return <details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Support routing & escalation settings</summary><form action={saveSupportAutomation.bind(null,schoolSlug)} className="mt-4 space-y-3"><p className="text-sm text-muted-foreground">Route new tickets only to existing authorized support managers. Existing tickets remain unchanged.</p><div className="grid gap-2 sm:grid-cols-2">{Object.values(SupportTicketType).map(type=><label key={type} className="grid gap-1 text-sm">{type.replaceAll("_"," ")}<FormSelect name={"assign-"+type} ariaLabel={type.replaceAll("_"," ")} defaultValue={policy.assignments[type]??""} triggerClassName="h-10 text-sm sm:h-10" options={[{value:"",label:"Manual assignment"},...managers.map(m=>({value:m.userId,label:[m.user.firstName,m.user.lastName].filter(Boolean).join(" ")||m.role}))]}/></label>)}</div><label className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox name="escalationEnabled" defaultChecked={policy.escalationEnabled}/> Send overdue SLA alerts to existing support administrators</label><label className="flex items-center gap-2 text-sm">Additional grace period (hours)<Input type="number" name="escalationGraceHours" min={0} max={168} required defaultValue={policy.escalationGraceHours} className="w-24"/></label><Button type="submit">Save routing policy</Button></form></details>;
}
