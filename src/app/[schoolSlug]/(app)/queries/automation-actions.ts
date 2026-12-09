"use server";
import { revalidatePath } from "next/cache";
import { requireMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { SupportTicketType } from "@/generated/prisma/enums";
import { supportAutomationSchema } from "@/lib/support-automation";
export async function saveSupportAutomation(schoolSlug:string,form:FormData){
 const actor=await requireMembership(schoolSlug);
 if(!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role)||!hasModuleAccess(actor,"SUPPORT","MANAGE")||!isRouteAllowed(actor.school,"queries"))throw new ApiError(403,"School administrator required.");
 const assignments=Object.fromEntries(Object.values(SupportTicketType).flatMap(type=>{const v=form.get("assign-"+type);return typeof v==="string"&&v.trim()?[[type,v.trim()]]:[];}));
 const input=supportAutomationSchema.parse({assignments,escalationEnabled:form.get("escalationEnabled")==="on",escalationGraceHours:Number(form.get("escalationGraceHours"))});
 await prisma.$transaction(async tx=>{
  const fresh=await tx.membership.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN"]}}});
  if(!fresh||!hasModuleAccess(fresh,"SUPPORT","MANAGE"))throw new ApiError(403,"School administrator required.");
  const ids=[...new Set(Object.values(input.assignments))];
  const members=await tx.membership.findMany({where:{schoolId:actor.schoolId,isActive:true,userId:{in:ids},role:{notIn:["PARENT","STUDENT"]}}});
  if(members.length!==ids.length||members.some(m=>!hasModuleAccess(m,"SUPPORT","MANAGE")))throw new ApiError(400,"Select authorized support managers in this school.");
  await tx.school.update({where:{id:actor.schoolId},data:{supportAutomation:input}});
  await writeAuditLog(tx,{actor,module:"SYSTEM",action:"UPDATE",entityType:"SUPPORT_AUTOMATION",entityId:actor.schoolId,summary:"Updated support routing and escalation configuration."});
 },{isolationLevel:"Serializable"});
 revalidatePath("/"+schoolSlug+"/queries");
}
