import { prisma } from "@/lib/prisma";
import { getMultiYearComparison } from "@/features/reports/multiyear.service";
import { getCachedSchoolReport } from "@/features/reports/analytics-cache";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { getOperationalIntelligence } from "@/features/reports/operational-intelligence";
import { getImprovementSummary } from "@/features/student-follow-ups/improvement-evidence";
import { getDecisionEvidence } from "@/features/reports/decision-evidence";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";

export async function GET(request:Request) {
  return apiHandler(async () => {
    const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const requestedYear=new URL(request.url).searchParams.get("academicYearId")||undefined;
    const academicYears=await prisma.academicYear.findMany({where:{schoolId:membership.schoolId},orderBy:{startDate:"desc"},select:{id:true,name:true,active:true,startDate:true}});
    if(requestedYear&&!academicYears.some(year=>year.id===requestedYear))return ApiResponse.error("Academic year not found.",404);
    const selectedYear = academicYears.find(year => year.id === requestedYear) ?? academicYears.find(year => year.active);
    const report = await getCachedSchoolReport(membership.schoolId, {
      academicYearId: requestedYear,
      from: selectedYear?.startDate.toISOString().slice(0, 10),
    });

    if (!report) return ApiResponse.success({ available: false, academicYears });

    const canRead = (route:string,module:StaffPermissionModule) =>
      isRouteAllowed(membership.school,route) && isMemberRouteAllowed(membership,route) && hasModuleAccess(membership,module,"VIEW");
    const canReadDecision = ["SUPER_ADMIN","SCHOOL_ADMIN"].includes(membership.role) && canRead("reports","REPORTS") && canRead("management-analytics","REPORTS");
    const scope={schoolId:membership.schoolId,...report.scope};
    const [operationsIntelligence,decisionEvidence] = canReadDecision ? await Promise.all([
      getOperationalIntelligence(scope,{finance:canRead("fees/outstanding","FEES"),admissions:canRead("admissions","ADMISSIONS")&&canRead("admissions/reviews","ADMISSIONS"),staff:canRead("timetable/teacher","TIMETABLE")&&canRead("teacher-allocations","ACADEMICS"),daily:canRead("student-follow-ups","LEARNING")}),
      canRead("exams","LEARNING")?getDecisionEvidence(scope).catch(()=>null):null,
    ]) : [null,null];
    const academicImprovement = canReadDecision && canRead("student-follow-ups","LEARNING") && canRead("exams","LEARNING") ? await getImprovementSummary(scope).catch(()=>null) : null;
    const multiYear=canReadDecision?await getMultiYearComparison(membership.schoolId,report.scope,{students:canRead("students","STUDENTS"),attendance:canRead("attendance/reports/low","ATTENDANCE"),academics:canRead("exams","LEARNING"),finance:canRead("fees/outstanding","FEES")}).catch(()=>null):null;
    return ApiResponse.success({
      available: true,
      academicYears,
      multiYear,
      academicImprovement,
      decisionIntelligence:operationsIntelligence,
      decisionEvidence,
      scope: report.scope,
      students: {
        total: report.students.total,
        classes: report.students.classes.slice(0, 8),
      },
      attendance: {
        percentage: report.attendance.percentage,
        sessions: report.attendance.sessions,
        total: report.attendance.total,
        lowCount: report.attendance.lowCount,
        daily: report.attendance.daily.map((day) => ({ date: day.date, absent: day.absent })),
      },
      fees: {
        collected: report.fees.collected,
        outstanding: report.fees.outstanding,
        payable: report.fees.payable,
        payments: report.fees.payments,
      },
      academics: {
        averagePercentage: report.academics.averagePercentage,
        passPercentage: report.academics.passPercentage,
        homework: report.academics.homework,
        subjects: report.academics.subjects.slice(0, 6),
      },
      operations: report.operations,
    });
  });
}
