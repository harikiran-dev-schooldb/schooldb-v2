import { AdmissionApplicationStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { prisma } from "@/lib/prisma";
import { hasModuleAccess, isModuleEnabledForSchool } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { admissionWorkspaceOptions } from "@/features/admissions/workspace.service";
import { calculateExactAge, eligibleClassIds } from "@/features/admissions/age-policy";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"]);
    if (!isRouteAllowed(actor.school, "admissions") || !isModuleEnabledForSchool(actor.school, "ADMISSIONS") || !hasModuleAccess(actor, "ADMISSIONS", "VIEW")) {
      return ApiResponse.error("Admissions is not enabled for this account.", 403);
    }
    const admin = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role);
    const canManage = hasModuleAccess(actor, "ADMISSIONS", "MANAGE");
    const query = new URL(request.url).searchParams;
    const options = await admissionWorkspaceOptions(actor.schoolId);
    const year = options.years.find(item => item.id === query.get("year")) ?? options.years[0];
    const page = Math.max(1, Math.min(1000, Number.parseInt(query.get("page") ?? "1", 10) || 1));
    const view = query.get("view") ?? "enquiries";
    if (!["enquiries", "applications", "followups", "recovery", "parent-inbox", "overview"].includes(view)) return ApiResponse.error("Unknown admissions view.", 400);
    if (["recovery","parent-inbox"].includes(view) && !admin) return ApiResponse.error("Administrator required.", 403);
    const base = { ...options, yearId: year?.id ?? "", canManage, admin, page, pageSize: 20 };
    if (!year) return ApiResponse.success({ ...base, rows: [], total: 0, counts: {}, staff: [] });
    const scope = { schoolId: actor.schoolId, academicYearId: year.id };
    const search = (query.get("q") ?? "").trim().slice(0, 100);
    const text = { contains: search, mode: "insensitive" as const };
    const [enquiryCounts, applicationCounts, staff, pendingFollowups, closureCounts] = await Promise.all([
      admin ? prisma.admissionEnquiry.groupBy({by:["state"], where:scope, _count:{_all:true}}) : Promise.resolve([]),
      admin ? prisma.admissionApplication.groupBy({by:["status"], where:scope, _count:{_all:true}}) : Promise.resolve([]),
      canManage ? prisma.membership.findMany({where:{schoolId:actor.schoolId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST","TEACHER"]}},select:{id:true,role:true,designation:true,user:{select:{firstName:true,lastName:true}}},take:200}) : Promise.resolve([]),
      admin ? prisma.admissionContactTask.count({where:{schoolId:actor.schoolId,completedAt:null,OR:[{enquiry:{...scope,state:{in:["OPEN","LINKED"]}}},{application:scope}]}}) : Promise.resolve(0),
      admin ? prisma.admissionEnquiry.groupBy({by:["closeReason"],where:{...scope,state:"CLOSED"},_count:{_all:true}}) : Promise.resolve([]),
    ]);
    const shared = {...base, staff:staff.map(x=>({id:x.id,role:x.role,name:[x.user.firstName,x.user.lastName].filter(Boolean).join(" ")||x.designation||"School staff"})),counts:{enquiries:Object.fromEntries(enquiryCounts.map(x=>[x.state,x._count._all])),applications:Object.fromEntries(applicationCounts.map(x=>[x.status,x._count._all])),pendingFollowups,closureReasons:Object.fromEntries(closureCounts.map(x=>[x.closeReason??"NOT_RECORDED",x._count._all]))}};
    if (view === "overview") return ApiResponse.success({...shared,rows:[],total:0});
    if (view === "applications") {
      const requestedStatus = query.get("status");
      const status = Object.values(AdmissionApplicationStatus).find((value) => value === requestedStatus);
      const where: Prisma.AdmissionApplicationWhereInput = {
        ...scope,
        ...(requestedStatus === "NEEDS_REVIEW" ? { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } : status ? { status } : {}),
        ...(search ? { OR: [{ studentName: text }, { applicationNo: text }] } : {}),
      };
      const [total,rows]=await Promise.all([prisma.admissionApplication.count({where}),prisma.admissionApplication.findMany({where,orderBy:[{submittedAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:20,select:{id:true,studentName:true,applicationNo:true,status:true,applyingClass:{select:{name:true}},entranceStage:true,interviewStage:true,entranceAt:true,interviewAt:true,entranceMemberId:true,interviewMemberId:true,documentReviewRequired:true,documents:{where:{schoolId:actor.schoolId},select:{id:true,type:true,originalName:true,reviewStatus:true},orderBy:{createdAt:"asc"}}}})]);
      return ApiResponse.success({...shared,total,rows});
    }
    if (view === "followups") {
      const where: Prisma.AdmissionContactTaskWhereInput = {schoolId:actor.schoolId,...(!admin?{assignedMemberId:actor.id}:{}),OR:[{enquiry:{...scope,state:{in:["OPEN","LINKED"]}}},{application:scope}]};
      const [total,rows]=await Promise.all([prisma.admissionContactTask.count({where}),prisma.admissionContactTask.findMany({where,orderBy:[{completedAt:{sort:"asc",nulls:"first"}},{dueAt:"asc"},{id:"asc"}],skip:(page-1)*20,take:20,select:{id:true,assignedName:true,dueAt:true,note:true,outcome:true,completionNote:true,completedAt:true,enquiry:{select:{studentName:true}},application:{select:{studentName:true}}}})]);
      return ApiResponse.success({...shared,total,rows});
    }
    const where = {...scope,state:view==="recovery"?"CLOSED" as const:view==="parent-inbox"?"PENDING" as const:{in:["OPEN","LINKED"] as ("OPEN"|"LINKED")[]},...(search?{OR:[{studentName:text},{parentName:text}]}:{})};
    const [total,rows]=await Promise.all([prisma.admissionEnquiry.count({where}),prisma.admissionEnquiry.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:20,select:{id:true,studentName:true,parentName:true,dob:true,state:true,classId:true,applyingClass:{select:{name:true}},notes:true,closeReason:true,closeRemarks:true,closedAt:true,closedByName:true,application:{select:{applicationNo:true}}}})]);
    const dob = query.get("dob") ?? "";
    return ApiResponse.success({...shared,total,rows,age:year.policy?calculateExactAge(dob,year.policy.ageAsOfDate):null,eligibleClassIds:eligibleClassIds(dob,year.policy)});
  });
}
