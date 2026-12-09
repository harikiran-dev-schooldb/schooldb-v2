import { z } from "zod";
import { SupportTicketType } from "../generated/prisma/enums.ts";
import type { Prisma } from "@/generated/prisma/client";
import { hasModuleAccess } from "./staff-permissions.ts";
export const supportAutomationSchema=z.object({
 assignments:z.partialRecord(z.enum(SupportTicketType),z.string().trim().min(1).max(128)).default({}),
 escalationEnabled:z.boolean().default(true),
 escalationGraceHours:z.number().int().min(0).max(168).default(0),
}).strict();
export function parseSupportAutomation(value:unknown){
 const parsed=supportAutomationSchema.safeParse(value??{});
 return parsed.success?parsed.data:{assignments:{},escalationEnabled:false,escalationGraceHours:0} as ReturnType<typeof supportAutomationSchema.parse>;
}
export async function supportAutoAssignee(tx:Prisma.TransactionClient,schoolId:string,type:SupportTicketType){
 const school=await tx.school.findUnique({where:{id:schoolId},select:{supportAutomation:true}});
 const id=parseSupportAutomation(school?.supportAutomation).assignments[type];
 if(!id)return null;
 const member=await tx.membership.findFirst({where:{schoolId,userId:id,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN","ACCOUNTANT","RECEPTIONIST","TEACHER"]}},select:{userId:true,role:true,customPermissionsEnabled:true,permissions:true}});
 // Only staff already authorized to manage support; auto-assignment must not broaden contact visibility.
 return member&&hasModuleAccess(member,"SUPPORT","MANAGE")?member.userId:null;
}
