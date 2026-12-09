import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { ADMISSION_APPROVAL } from "./policy";

// Generic admin notices only. No student, parent, maker or decision details.
export async function queueGovernanceEscalations(now = new Date()) {
  const requests = await prisma.governanceRequest.findMany({
    where: {kind:ADMISSION_APPROVAL,status:"PENDING",escalatedAt:null,dueAt:{lte:now},
      school:{governancePolicies:{some:{kind:ADMISSION_APPROVAL,enabled:true}}}},
    select:{id:true,schoolId:true,school:{select:{routeAccessRestricted:true,allowedRoutes:true}}},
    orderBy:[{dueAt:"asc"},{id:"asc"}],take:100,
  });
  let queued = 0;
  for (const request of requests) {
    if (!isRouteAllowed(request.school,"admissions") || !isRouteAllowed(request.school,"notification-inbox")) continue;
    const key = "governance-overdue:" + request.id;
    const result = await prisma.$transaction(async tx => {
      const pending = await tx.governanceRequest.findFirst({where:{id:request.id,schoolId:request.schoolId,status:"PENDING",escalatedAt:null,dueAt:{lte:now}},select:{id:true}});
      if (!pending) return false;
      if(!await tx.governancePolicy.findFirst({where:{schoolId:request.schoolId,kind:ADMISSION_APPROVAL,enabled:true},select:{id:true}}))return false;
      const admin = await tx.membership.findFirst({where:{schoolId:request.schoolId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN"]}},select:{userId:true}});
      if (!admin) return false;
      const claim = await tx.governanceRequest.updateMany({where:{id:request.id,schoolId:request.schoolId,status:"PENDING",escalatedAt:null},data:{escalatedAt:now}});
      if (claim.count !== 1) return false;
      const announcement = await tx.announcement.upsert({where:{dedupeKey:key},create:{
        schoolId:request.schoolId,title:"Overdue approval request",body:"An independent admission approval is overdue. Open Admissions → Approval Inbox to review pending decisions.",
        category:"GENERAL",priority:"NORMAL",targetType:"ADMIN",targetLabel:"School administrators",sourceType:"GOVERNANCE_ESCALATION",sourceId:request.id,
        dedupeKey:key,createdBy:admin.userId,publishedAt:now,expiresAt:new Date(now.getTime()+7*86400000),
      },update:{},select:{id:true}});
      await tx.pushDeliveryJob.upsert({where:{announcementId:announcement.id},create:{schoolId:request.schoolId,announcementId:announcement.id,nextAttemptAt:now},update:{}});
      return true;
    });
    if (result) queued++;
  }
  return {queued};
}
