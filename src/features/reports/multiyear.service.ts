import "server-only";
import {prisma} from "@/lib/prisma";
import {getCachedSchoolReport} from "./analytics-cache";
import {comparableWindows,retention,difference} from "./multiyear-core";
type Scope={academicYearId:string;syllabusId?:string;branchId?:string;classId?:string;sectionId?:string;from:string;to:string};
export type ComparisonPermissions={students:boolean;attendance:boolean;academics:boolean;finance:boolean};
export type ComparisonRow={label:string;previous:number|null;current:number|null;change:number|null;unit:string};
type CohortRow={className:string;previous:number;returned:number;promoted:number;detained:number;graduated:number;notReturned:number};
export async function getMultiYearComparison(schoolId:string,scope:Scope,permissions:ComparisonPermissions){
 const currentYear=await prisma.academicYear.findFirst({where:{schoolId,id:scope.academicYearId},select:{id:true,name:true,startDate:true,endDate:true}});
 if(!currentYear)return null;
 const previousYear=await prisma.academicYear.findFirst({where:{schoolId,endDate:{lt:currentYear.startDate}},orderBy:{endDate:"desc"},select:{id:true,name:true,startDate:true,endDate:true}});
 if(!previousYear)return null;
 const windows=comparableWindows(currentYear,previousYear,scope.from,scope.to);
 if(!windows)return null;
 const filters={syllabusId:scope.syllabusId,branchId:scope.branchId,classId:scope.classId,sectionId:scope.sectionId};
 const [current,previous]=await Promise.all([
 getCachedSchoolReport(schoolId,{...filters,academicYearId:currentYear.id,from:windows.currentFrom,to:windows.currentTo}),
 getCachedSchoolReport(schoolId,{...filters,academicYearId:previousYear.id,from:windows.previousFrom,to:windows.previousTo})]);
 if(!current||!previous)return null;
 const metrics:ComparisonRow[]=[];
 function add(label:string,prior:number|null,next:number|null,unit=""){metrics.push({label,previous:prior,current:next,change:difference(next,prior),unit});}
 if(permissions.students)add("Enrollment strength (recorded past / active current)",previous.students.total,current.students.total);
 if(permissions.attendance)add("Attendance",previous.attendance.total?previous.attendance.percentage:null,current.attendance.total?current.attendance.percentage:null,"%");
 if(permissions.academics){add("Average numeric marks",previous.academics.marks?previous.academics.averagePercentage:null,current.academics.marks?current.academics.averagePercentage:null,"%");add("Subject mark pass rate",previous.academics.marks?previous.academics.passPercentage:null,current.academics.marks?current.academics.passPercentage:null,"%");}
 if(permissions.finance){add("Successful receipts in period",previous.fees.payments,current.fees.payments);add("Collected in period",previous.fees.collected,current.fees.collected,"INR");add("Year ledger payable (current snapshot)",previous.fees.payable,current.fees.payable,"INR");add("Year ledger balance (current snapshot)",previous.fees.outstanding,current.fees.outstanding,"INR");}
 // Promotion and retention are school-wide cohort outcomes, not date-window metrics.
 const cohorts=permissions.students&&!scope.syllabusId&&!scope.branchId&&!scope.classId&&!scope.sectionId?await prisma.$queryRaw<CohortRow[]>`
 WITH source AS (
 SELECT e.id,e."studentId",e."classId",c.name AS "className",c."displayOrder",n.id AS next_id,n."promotedFromId",n."classId" AS next_class,
 (n.id IS NULL AND (EXISTS(SELECT 1 FROM "StudentActivity" a WHERE a."schoolId"=e."schoolId" AND a."studentId"=e."studentId" AND a."enrollmentId"=e.id AND a."sourceType"='ACADEMIC_YEAR_GRADUATION') OR (st.status='ALUMNI' AND EXISTS(SELECT 1 FROM "AlumniProfile" ap WHERE ap."schoolId"=e."schoolId" AND ap."studentId"=e."studentId" AND ap."graduationYear"=extract(year from ${previousYear.endDate}::timestamp))))) AS graduate
 FROM "StudentEnrollment" e JOIN "Student" st ON st.id=e."studentId" AND st."schoolId"=e."schoolId"
 JOIN "Class" c ON c.id=e."classId" AND c."schoolId"=e."schoolId"
 LEFT JOIN "StudentEnrollment" n ON n."studentId"=e."studentId" AND n."schoolId"=e."schoolId" AND n."academicYearId"=${currentYear.id}
 WHERE e."schoolId"=${schoolId} AND e."academicYearId"=${previousYear.id}
 )
 SELECT "className",count(*)::int AS previous,count(*) FILTER(WHERE next_id IS NOT NULL)::int AS returned,
 count(*) FILTER(WHERE "promotedFromId"=id AND next_class<>"classId")::int AS promoted,
 count(*) FILTER(WHERE "promotedFromId"=id AND next_class="classId")::int AS detained,
 count(*) FILTER(WHERE graduate)::int AS graduated,count(*) FILTER(WHERE next_id IS NULL AND NOT graduate)::int AS "notReturned"
 FROM source GROUP BY "className","displayOrder" ORDER BY "displayOrder","className"`: [];
 const totals=cohorts.reduce((a,b)=>({previous:a.previous+b.previous,returned:a.returned+b.returned,promoted:a.promoted+b.promoted,detained:a.detained+b.detained,graduated:a.graduated+b.graduated,notReturned:a.notReturned+b.notReturned}),{previous:0,returned:0,promoted:0,detained:0,graduated:0,notReturned:0});
 const newToYear=cohorts.length?await prisma.studentEnrollment.count({where:{schoolId,academicYearId:currentYear.id,student:{enrollments:{none:{schoolId,academicYearId:previousYear.id}}}}}):null;
 return {currentYear:currentYear.name,previousYear:previousYear.name,windows,metrics,cohorts,totals,newToYear,retention:cohorts.length?retention(totals.returned,totals.previous-totals.graduated):null};
}
