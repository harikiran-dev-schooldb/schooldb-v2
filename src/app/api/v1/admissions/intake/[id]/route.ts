import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { writeAuditLog } from "@/lib/audit";
import { enquiryClosedTaskOutcome } from "@/features/admissions/intake-policy";
import { enquiryActionSchema } from "@/features/admissions/intake.schema";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST"]);
    if (!hasModuleAccess(actor, "ADMISSIONS", "MANAGE")) throw new ApiError(403, "Admissions management access required.");
    const { id } = await params;
    const input = await enquiryActionSchema.parseAsync(await request.json());
    await prisma.$transaction(async (tx) => {
      if(input.action==="ACCEPT"||input.action==="DISMISS"||input.action==="REOPEN") {
        if(!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role))throw new ApiError(403,"Administrator review required.");
        const record=await tx.admissionEnquiry.findFirst({where:{id,schoolId:actor.schoolId,state:input.action==="REOPEN"?"CLOSED":"PENDING"}});
        if(!record)throw new ApiError(404,"Enquiry not found for this action.");
        if(input.action!=="DISMISS") {
          const duplicate=await tx.admissionEnquiry.findFirst({where:{schoolId:actor.schoolId,id:{not:id},academicYearId:record.academicYearId,mobile:record.mobile,studentName:{equals:record.studentName,mode:"insensitive"},state:{in:["OPEN","LINKED"]}}});
          if(duplicate)throw new ApiError(409,"An active matching enquiry already exists.");
        }
        const changed=await tx.admissionEnquiry.updateMany({where:{id,schoolId:actor.schoolId,state:record.state},data:input.action==="DISMISS"?{state:"DISMISSED",studentName:"",parentName:"",mobile:"",dob:null,notes:null}:{state:"OPEN", ...(input.action==="REOPEN"?{closeReason:null,closeRemarks:null,closedAt:null,closedByUserId:null,closedByName:null}:{})}});
        if(changed.count!==1)throw new ApiError(409,"Enquiry was already updated.");
        await writeAuditLog(tx,{actor,module:"ADMISSIONS",action:"UPDATE",entityType:"ADMISSION_ENQUIRY",entityId:id,summary:"Admission enquiry "+input.action.toLowerCase(), ...(input.action==="REOPEN"?{metadata:{previousReason:record.closeReason,previousRemarks:record.closeRemarks,previousClosedAt:record.closedAt?.toISOString()??null,previousClosedByName:record.closedByName,previousClosedByUserId:record.closedByUserId}}:{})});
        return;
      }
      const enquiry = await tx.admissionEnquiry.findFirst({ where: { id, schoolId: actor.schoolId, state: "OPEN" } });
      if (!enquiry) throw new ApiError(404, "Open enquiry not found.");
      let applicationId: string | undefined;
      if (input.action === "LINK") {
        const application = await tx.admissionApplication.findFirst({ where: {
          schoolId: actor.schoolId, applicationNo: input.applicationNo.toUpperCase(),
          academicYearId: enquiry.academicYearId, applyingClassId: enquiry.classId,
          studentName: { equals: enquiry.studentName, mode: "insensitive" },
          ...(enquiry.dob ? { dob: enquiry.dob } : {}),
          OR: [{ fatherPhone: enquiry.mobile }, { motherPhone: enquiry.mobile }, { guardianPhone: enquiry.mobile }],
          enquiry: { is: null },
        }, select: { id: true } });
        if (!application) throw new ApiError(400, "No unlinked matching application in this school, year and class. Verify student name, birth date and mobile.");
        applicationId = application.id;
      }
      const closedAt = new Date();
      const closedByName = [actor.user.firstName, actor.user.lastName].filter(Boolean).join(" ").trim() || actor.designation || actor.user.email || "School staff";
      const changed = await tx.admissionEnquiry.updateMany({
        where: { id, schoolId: actor.schoolId, state: "OPEN" },
        data: input.action === "CLOSE"
          ? { state: "CLOSED", closeReason: input.reason, closeRemarks: input.remarks || null, closedAt, closedByUserId: actor.userId, closedByName }
          : { state: "LINKED", applicationId },
      });
      if (changed.count !== 1) throw new ApiError(409, "Enquiry was already updated.");
      const cancelled = input.action === "CLOSE"
        ? await tx.admissionContactTask.updateMany({
            where: { schoolId: actor.schoolId, enquiryId: id, completedAt: null },
            data: { completedAt: closedAt, outcome: enquiryClosedTaskOutcome, completionNote: "Automatically cancelled because the enquiry was closed." },
          })
        : { count: 0 };
      await writeAuditLog(tx, { actor, module: "ADMISSIONS", action: "UPDATE", entityType: "ADMISSION_ENQUIRY", entityId: id, summary: input.action === "LINK" ? "Linked enquiry to a verified application." : "Closed enquiry.", metadata: input.action === "CLOSE" ? { reason: input.reason, remarks: input.remarks || null, cancelledFollowUps: cancelled.count } : { applicationId: applicationId ?? null } });
    }, { isolationLevel: "Serializable" });
    return ApiResponse.success(null, "Enquiry updated.");
  });
}
