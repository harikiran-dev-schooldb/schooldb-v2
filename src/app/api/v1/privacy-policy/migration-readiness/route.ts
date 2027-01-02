import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { schoolMigrationReadiness, readMigrationReadiness } from "@/features/privacy/migration-readiness.service";
import { canManageSchoolPrivacy, canOwnSchoolVault, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export async function GET() {
  let response:Response;
  try {
    const actor=await requireMembership();
    if(!canManageSchoolPrivacy(actor))throw new ApiError(403,"School privacy management permission required.");
    await requireRecentAuthentication(actor);
    response=ApiResponse.success(await schoolMigrationReadiness(actor.schoolId));
  }catch(error){
    response=error instanceof ApiError?ApiResponse.error(error.message,error.status):ApiResponse.error("Migration readiness could not be calculated.",500);
  }
  response.headers.set("Cache-Control","private, no-store");
  return response;
}

const acknowledgement=z.object({action:z.literal("REVIEW_ONLY"),acknowledgeNoDeletion:z.literal(true)}).strict();

export async function POST(request:Request) {
  let response:Response;
  try {
    const actor=await requireMembership();
    if(!canOwnSchoolVault(actor))throw new ApiError(403,"Designated Principal required.");
    await requireRecentAuthentication(actor);
    if(!acknowledgement.safeParse(await request.json()).success)throw new ApiError(400,"Explicit review-only acknowledgement required.");
    const receipt=await prisma.$transaction(async tx=>{
      const [membership,event]=await Promise.all([
        tx.membership.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,isActive:true},select:{role:true,designation:true,isActive:true,isPrivacyAuthority:true}}),
        tx.authenticationEvent.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,expiresAt:{gt:new Date()}},select:{id:true}}),
      ]);
      if(!membership||!canOwnSchoolVault(membership)||!event)throw new ApiError(403,"Recent Principal authorization required.");
      const report=await readMigrationReadiness(tx,actor.schoolId);
      const audit=await writeAuditLog(tx,{actor:{...actor,user:{firstName:actor.user.firstName,lastName:actor.user.lastName}},module:"SYSTEM",action:"UPDATE",entityType:"CONTACT_MIGRATION_PREFLIGHT",entityId:actor.schoolId,summary:"Recorded Principal migration preflight review; cutover remains locked.",metadata:{coverage:report.coverage,gates:report.gates,blockers:report.blockers,cutoverReady:false}});
      return {receiptId:audit.id,report,cutoverReady:false};
    },{isolationLevel:"Serializable"});
    response=ApiResponse.success(receipt);
  }catch(error){
    response=error instanceof ApiError?ApiResponse.error(error.message,error.status):ApiResponse.error("Migration review could not be recorded.",500);
  }
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
