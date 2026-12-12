import { z } from "zod";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiResponse } from "@/lib/response";
export async function PATCH(request:Request) {
  return apiHandler(async()=>{
    const actor=await requireAutomationAccess(true);
    const {paused}=z.strictObject({paused:z.boolean()}).parse(await request.json());
    await prisma.$transaction(async tx=>{
      await tx.school.update({where:{id:actor.schoolId},data:{automationPaused:paused}});
      await writeAuditLog(tx,{actor,module:"COMMUNICATION",action:paused?"DISABLE":"ENABLE",entityType:"AUTOMATION_PAUSE",entityId:actor.schoolId,summary:paused?"Paused school automation.":"Resumed school automation."});
    });
    return ApiResponse.success({paused});
  });
}
