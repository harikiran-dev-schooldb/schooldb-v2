import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { appointmentKey, appointmentWindow, indiaDay } from "./reminder-policy";
import type { Prisma } from "@/generated/prisma/client";

const roles = ["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST","TEACHER"] as const;
type Notice={schoolId:string;memberId:string;key:string;applicationId?:string;title:string;body:string;expiresAt:Date};
async function enqueue(notice:Notice,now:Date){
 return prisma.$transaction(async tx=>{
  const member=await tx.membership.findFirst({where:{id:notice.memberId,schoolId:notice.schoolId,isActive:true,role:{in:[...roles]}},select:{id:true,role:true,permissions:true,customPermissionsEnabled:true,school:{select:{routeAccessRestricted:true,allowedRoutes:true}}}});
  const setting=await tx.schoolAdmissionSetting.findUnique({where:{schoolId:notice.schoolId},select:{admissionRemindersEnabled:true}});
  if(!member||!setting?.admissionRemindersEnabled||!hasModuleAccess(member,"ADMISSIONS","VIEW")||!isRouteAllowed(member.school,"admissions")||!isRouteAllowed(member.school,"notification-inbox"))return false;
  const announcement=await tx.announcement.upsert({where:{dedupeKey:notice.key},create:{schoolId:notice.schoolId,title:notice.title,body:notice.body,category:"GENERAL",priority:"NORMAL",targetType:"ADMISSION_STAFF",targetId:notice.memberId,targetLabel:"Assigned admissions staff",sourceType:"ADMISSION_STAFF_REMINDER",sourceId:notice.applicationId,dedupeKey:notice.key,createdBy:"SYSTEM",publishedAt:now,expiresAt:notice.expiresAt},update:{},select:{id:true}});
  await tx.pushDeliveryJob.upsert({where:{announcementId:announcement.id},create:{schoolId:notice.schoolId,announcementId:announcement.id,nextAttemptAt:now},update:{}});
  return true;
 });
}
export async function queueStaffAdmissionReminders(now=new Date(),mode:"daily"|"timed"="daily"){
 // Explicit deployment opt-in pending complete audience/device verification.
 if(process.env.ADMISSION_STAFF_REMINDERS_ENABLED!=="true")return {staffRemindersQueued:0};
 const settings=await prisma.schoolAdmissionSetting.findMany({where:{admissionRemindersEnabled:true},select:{schoolId:true}});
 let queued=0;
 for(const {schoolId} of settings){
  const next=new Date(now.getTime()+86400000);
  const window=mode==="timed"?appointmentWindow(now):{lte:next};
  const enabled:Prisma.AdmissionApplicationWhereInput={schoolId,academicYear:{schoolId,admissionsEnabled:true},status:{in:["SUBMITTED","UNDER_REVIEW","WAITLISTED"]}};
  const [entrance,interviews,tasks]=await Promise.all([
   prisma.admissionApplication.findMany({where:{...enabled,entranceStage:"SCHEDULED",entranceAt:window,entranceMemberId:{not:null}},select:{id:true,entranceAt:true,entranceMemberId:true},orderBy:{entranceAt:"asc"},take:500}),
   prisma.admissionApplication.findMany({where:{...enabled,interviewStage:"SCHEDULED",interviewAt:window,interviewMemberId:{not:null}},select:{id:true,interviewAt:true,interviewMemberId:true},orderBy:{interviewAt:"asc"},take:500}),
   mode==="daily"?prisma.admissionContactTask.groupBy({by:["assignedMemberId"],where:{schoolId,completedAt:null,dueAt:{lte:next},OR:[{application:{schoolId,academicYear:{schoolId,admissionsEnabled:true},status:{in:["DRAFT","SUBMITTED","UNDER_REVIEW","APPROVED","WAITLISTED"]}}},{enquiry:{schoolId,academicYear:{schoolId,admissionsEnabled:true},state:{in:["OPEN","LINKED"]}}}]},_count:{_all:true}}):Promise.resolve([]),
  ]);
  const counts=new Set<string>();
  for(const task of tasks)counts.add(task.assignedMemberId);
  for(const a of [...entrance.map(a=>({id:a.id,at:a.entranceAt,member:a.entranceMemberId,stage:"entrance"})),...interviews.map(a=>({id:a.id,at:a.interviewAt,member:a.interviewMemberId,stage:"interview"}))]){
   if(!a.at||!a.member)continue;
   if(mode==="daily"){counts.add(a.member);continue;}
   if(await enqueue({schoolId,memberId:a.member,key:appointmentKey(schoolId,a.id,a.stage,a.member,a.at),applicationId:a.id,title:"Upcoming assigned admission appointment",body:"An assigned appointment is due within 30 minutes. Open Admissions to check current details.",expiresAt:a.at},now))queued++;
  }
  if(mode==="daily")for(const memberId of counts)if(await enqueue({schoolId,memberId,key:"admission-staff-daily:"+schoolId+":"+memberId+":"+indiaDay(now),title:"Your admissions tasks",body:"You have assigned admissions work due or overdue. Review your current tasks in SchoolDB.",expiresAt:next},now))queued++;
 }
 return {staffRemindersQueued:queued};
}
