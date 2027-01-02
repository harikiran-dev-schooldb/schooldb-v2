import { apiHandler } from "@/lib/api";
import { requireSynchronousFinancialExport } from "@/features/finance-governance/export-access";
import { requireGranularAction } from "@/lib/auth";
import {NextRequest,NextResponse} from "next/server";
import {requireRoleStrict as requireRole} from "@/lib/auth";
import {isRouteAllowed} from "@/lib/route-access";
import {isMemberRouteAllowed} from "@/lib/navigation-access";
import {hasModuleAccess,type StaffPermissionModule} from "@/lib/staff-permissions";
import {getMultiYearComparison} from "@/features/reports/multiyear.service";
import {createSchoolReportWorkbook,safeReportFilename} from "@/lib/reports/excel";
import {getCachedSchoolReport} from "@/features/reports/analytics-cache";
export const runtime="nodejs";
export async function GET(request:NextRequest,{params}:{params:Promise<{schoolSlug:string}>}){
 return apiHandler(async () => {
 const {schoolSlug}=await params;
 const tenant=await requireRole(["SUPER_ADMIN","SCHOOL_ADMIN"],schoolSlug);
 const canRead=(route:string,module:StaffPermissionModule)=>isRouteAllowed(tenant.school,route)&&isMemberRouteAllowed(tenant,route)&&hasModuleAccess(tenant,module,"VIEW");
 if(!canRead("reports","REPORTS")||!canRead("management-analytics","REPORTS"))return NextResponse.json({error:"Report access denied."},{status:403});
 if(canRead("fees/outstanding","FEES")) await requireSynchronousFinancialExport(schoolSlug);
 else await requireGranularAction("REPORTS","EXPORT",schoolSlug);
 const q=request.nextUrl.searchParams;
 const report=await getCachedSchoolReport(tenant.schoolId,{academicYearId:q.get("academicYearId")||undefined,syllabusId:q.get("syllabusId")||undefined,branchId:q.get("branchId")||undefined,classId:q.get("classId")||undefined,sectionId:q.get("sectionId")||undefined,from:q.get("from")||undefined,to:q.get("to")||undefined});
 if(!report)return NextResponse.json({error:"Report scope unavailable."},{status:404});
 const data=await getMultiYearComparison(tenant.schoolId,report.scope,{students:canRead("students","STUDENTS"),attendance:canRead("attendance/reports/low","ATTENDANCE"),academics:canRead("exams","LEARNING"),finance:canRead("fees/outstanding","FEES")});
 if(!data)return NextResponse.json({error:"Comparable year unavailable."},{status:404});
 const rows=[...data.metrics.map(m=>({measure:m.label,previous:m.previous,current:m.current,change:m.change,unit:m.unit==="%"?"% / percentage points":m.unit})),...data.cohorts.flatMap(c=>[{measure:c.className+" — prior cohort",previous:c.previous,current:null,change:null,unit:"students"},{measure:c.className+" — returned",previous:null,current:c.returned,change:null,unit:"students"},{measure:c.className+" — linked promotion",previous:null,current:c.promoted,change:null,unit:"students"},{measure:c.className+" — same-class link",previous:null,current:c.detained,change:null,unit:"students"},{measure:c.className+" — graduated",previous:null,current:c.graduated,change:null,unit:"students"},{measure:c.className+" — no next enrollment (excluding recorded graduates)",previous:null,current:c.notReturned,change:null,unit:"students"}])];
 const workbook=await createSchoolReportWorkbook({auditActor:tenant,schoolName:tenant.school.name,reportName:"Multi-year school intelligence",periodLabel:`${data.previousYear}: ${data.windows.previousFrom} – ${data.windows.previousTo} | ${data.currentYear}: ${data.windows.currentFrom} – ${data.windows.currentTo}`,rows,columns:[{header:"Measure",key:"measure",width:58,value:r=>r.measure},{header:data.previousYear,key:"previous",value:r=>r.previous},{header:data.currentYear,key:"current",value:r=>r.current},{header:"Change",key:"change",value:r=>r.change},{header:"Unit / basis",key:"unit",width:30,value:r=>r.unit}]});
 const buffer=await workbook.xlsx.writeBuffer();
 return new NextResponse(Buffer.from(buffer),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":`attachment; filename="${safeReportFilename(tenant.school.name)}-multi-year.xlsx"`,"Cache-Control":"no-store"}});
 });
}
