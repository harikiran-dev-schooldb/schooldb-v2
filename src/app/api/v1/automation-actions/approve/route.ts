import { z } from "zod";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request:Request) {
  return apiHandler(async()=>{
    const actor=await requireAutomationAccess(true);
    const {ruleId,expectedCount}=z.strictObject({ruleId:z.string().min(1).max(128),expectedCount:z.number().int().min(1).max(10000)}).parse(await request.json());
    const count=await prisma.$transaction(async tx=>{
      const rule=await tx.automationRule.findFirst({where:{id:ruleId,schoolId:actor.schoolId,enabled:true,school:{automationPaused:false}}});
      if(!rule) throw new ApiError(409,"Rule is disabled, paused or unavailable.");
      const where={schoolId:actor.schoolId,ruleId,status:"PENDING_APPROVAL" as const};
      const pending=await tx.automationAction.count({where});
      if(pending!==expectedCount) throw new ApiError(409,"Pending actions changed. Refresh and review again.");
      const result=await tx.automationAction.updateMany({where,data:{status:"QUEUED",nextAttemptAt:new Date()}});
      if(result.count!==expectedCount) throw new ApiError(409,"Pending actions changed. Refresh and review again.");
      await writeAuditLog(tx,{actor,module:"COMMUNICATION",action:"UPDATE",entityType:"AUTOMATION_RULE",entityId:ruleId,summary:"Approved reviewed automation actions for the queue.",metadata:{count:result.count}});
      return result.count;
    },{isolationLevel:"Serializable"});
    return ApiResponse.success({approved:count},"Approved for scheduled delivery. No messages sent by this request.");
  });
}
