import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { writeAuditLog } from "@/lib/audit";

const schema=z.object({adminFinalApproval:z.boolean(),reviewBeforeApproval:z.boolean()}).strict();
export async function PATCH(request:Request) {
 return apiHandler(async()=>{
  const actor=await requireRole(["SUPER_ADMIN","SCHOOL_ADMIN"]);
  if(!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role))throw new ApiError(403,"Administrator required.");
  const input=schema.parse(await request.json());
  const setting=await prisma.$transaction(async tx=>{
    const result=await tx.schoolAdmissionSetting.upsert({where:{schoolId:actor.schoolId},create:{schoolId:actor.schoolId,...input},update:input});
    await writeAuditLog(tx,{actor,module:"ADMISSIONS",action:"UPDATE",entityType:"ADMISSION_SETTING",entityId:result.id,summary:"Updated admission final approval policy.",metadata:input});
    return result;
  });
  return ApiResponse.success(setting,"Approval policy saved.");
 });
}
