import "server-only";
import { prisma } from "@/lib/prisma";
import type { DecisionScope } from "./decision-evidence";
import { decisionSchoolDate } from "./decision-metrics";

export type OperationsPermissions = { finance:boolean; admissions:boolean; staff:boolean; daily:boolean };

async function finance(scope:DecisionScope, asOf:string) {
  
  const rows = await prisma.$queryRaw<{ installments:number; payable:number; paid:number; rteWaivers:number; overdue:number; dueNext7:number; overdue30:number; overdue60:number }[]>`WITH ledger AS (
 SELECT i."dueDate",greatest(i."payableAmount"-i."paidAmount",0) AS balance,i."payableAmount" AS payable,i."paidAmount" AS paid,coalesce(i."rteWaiver",0) AS rte
 FROM "StudentFeeInstallment" i JOIN "StudentFeeItem" fi ON fi.id=i."studentFeeItemId" JOIN "StudentFee" f ON f.id=fi."studentFeeId"
 JOIN "StudentEnrollment" en ON en.id=f."studentEnrollmentId" AND en."schoolId"=f."schoolId"
 JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
 JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
 JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
 WHERE f."schoolId"=${scope.schoolId} AND en."academicYearId"=${scope.academicYearId} AND f.active AND (EXISTS (SELECT 1 FROM "AcademicYear" ay WHERE ay.id=en."academicYearId" AND ay."schoolId"=en."schoolId" AND ay."endDate"::date<CURRENT_DATE) OR (en.active AND st.status='ACTIVE'))
 AND (${scope.syllabusId || null}::text IS NULL OR b."syllabusId"=${scope.syllabusId || null}) AND (${scope.branchId || null}::text IS NULL OR c."branchId"=${scope.branchId || null})
 AND (${scope.classId || null}::text IS NULL OR en."classId"=${scope.classId || null}) AND (${scope.sectionId || null}::text IS NULL OR en."sectionId"=${scope.sectionId || null})
) SELECT count(*)::int AS installments,coalesce(sum(payable),0)::float8 AS payable,coalesce(sum(paid),0)::float8 AS paid,
 coalesce(sum(rte),0)::float8 AS "rteWaivers",
 coalesce(sum(balance) FILTER(WHERE "dueDate"<${asOf}::date),0)::float8 AS overdue,
 coalesce(sum(balance) FILTER(WHERE "dueDate">=${asOf}::date AND "dueDate"<=${asOf}::date+7),0)::float8 AS "dueNext7",
 coalesce(sum(balance) FILTER(WHERE "dueDate"<${asOf}::date-30),0)::float8 AS "overdue30",
 coalesce(sum(balance) FILTER(WHERE "dueDate"<${asOf}::date-60),0)::float8 AS "overdue60"
 FROM ledger`;
  return rows[0] ?? null;
}

async function admissions(scope:DecisionScope) {
  // Date range describes the creation cohort; stages are current.
  const rows = await prisma.$queryRaw<{ enquiries:number; linked:number; applications:number; converted:number; pendingReview:number; waitlisted:number; approved:number; rejected:number }[]>`WITH enquiries AS (
 SELECT q.id,q."applicationId",q.state FROM "AdmissionEnquiry" q
 JOIN "Class" qc ON qc.id=q."classId" AND qc."schoolId"=q."schoolId"
 JOIN "AcademicBranch" qb ON qb.id=qc."branchId" AND qb."schoolId"=q."schoolId"
 WHERE q."schoolId"=${scope.schoolId} AND q."academicYearId"=${scope.academicYearId}
 AND (${scope.syllabusId || null}::text IS NULL OR qb."syllabusId"=${scope.syllabusId || null}) AND (${scope.branchId || null}::text IS NULL OR qc."branchId"=${scope.branchId || null})
 AND (${scope.classId || null}::text IS NULL OR q."classId"=${scope.classId || null}) AND q."createdAt"::date BETWEEN ${scope.from}::date AND ${scope.to}::date
), applications AS (
 SELECT a.id,a.status,a."createdAt",a."submittedAt" FROM "AdmissionApplication" a
 JOIN "Class" ac ON ac.id=a."applyingClassId" AND ac."schoolId"=a."schoolId"
 JOIN "AcademicBranch" ab ON ab.id=ac."branchId" AND ab."schoolId"=a."schoolId"
 WHERE a."schoolId"=${scope.schoolId} AND a."academicYearId"=${scope.academicYearId}
 AND (${scope.syllabusId || null}::text IS NULL OR ab."syllabusId"=${scope.syllabusId || null}) AND (${scope.branchId || null}::text IS NULL OR ac."branchId"=${scope.branchId || null})
 AND (${scope.classId || null}::text IS NULL OR a."applyingClassId"=${scope.classId || null}) AND a."createdAt"::date BETWEEN ${scope.from}::date AND ${scope.to}::date
) SELECT (SELECT count(*)::int FROM enquiries) AS enquiries,
 (SELECT count(*)::int FROM enquiries q WHERE EXISTS(SELECT 1 FROM "AdmissionApplication" a WHERE a.id=q."applicationId" AND a."schoolId"=${scope.schoolId} AND a."academicYearId"=${scope.academicYearId})) AS linked,
 count(*)::int AS applications,count(*) FILTER(WHERE status='CONVERTED')::int AS converted,
 count(*) FILTER(WHERE status IN ('SUBMITTED','UNDER_REVIEW'))::int AS "pendingReview",
 count(*) FILTER(WHERE status='WAITLISTED')::int AS waitlisted,
 count(*) FILTER(WHERE status='APPROVED')::int AS approved,
 count(*) FILTER(WHERE status='REJECTED')::int AS rejected
 FROM applications`;
  return rows[0] ?? null;
}

async function staff(scope:DecisionScope) {
  
  const rows = await prisma.$queryRaw<{ teachers:number; unallocated:number; withoutTimetable:number; weeklySlots:number; maxSlots:number; averageSlots:number }[]>`WITH teachers AS (SELECT id FROM "Teacher" WHERE "schoolId"=${scope.schoolId} AND active),
 allocations AS (SELECT a."teacherId",count(DISTINCT (a."classId",a."sectionId",a."subjectId"))::int AS assigned FROM "TeacherAllocation" a JOIN teachers t ON t.id=a."teacherId" WHERE a."schoolId"=${scope.schoolId} AND a."academicYearId"=${scope.academicYearId} AND a.active GROUP BY 1),
 slots AS (SELECT a."teacherId",count(*)::int AS periods FROM "Timetable" tt JOIN "TeacherAllocation" a ON a.id=tt."teacherAllocationId" AND a."schoolId"=tt."schoolId" AND a."academicYearId"=tt."academicYearId" AND a.active JOIN teachers t ON t.id=a."teacherId" WHERE tt."schoolId"=${scope.schoolId} AND tt."academicYearId"=${scope.academicYearId} AND tt.active GROUP BY 1)
 SELECT count(*)::int AS teachers,count(*) FILTER(WHERE coalesce(a.assigned,0)=0)::int AS "unallocated",
 count(*) FILTER(WHERE coalesce(sl.periods,0)=0)::int AS "withoutTimetable",
 coalesce(sum(sl.periods),0)::int AS "weeklySlots",coalesce(max(sl.periods),0)::int AS "maxSlots",
 coalesce(round(avg(coalesce(sl.periods,0)),1),0)::float8 AS "averageSlots"
 FROM teachers t LEFT JOIN allocations a ON a."teacherId"=t.id LEFT JOIN slots sl ON sl."teacherId"=t.id`;
  return rows[0] ?? null;
}

async function daily(scope:DecisionScope, asOf:string) {
  
  const rows = await prisma.$queryRaw<{ open:number; overdue:number; dueToday:number; dueNext7:number }[]>`WITH tasks AS (SELECT f.id,f."dueDate",f.source FROM "StudentFollowUp" f JOIN "StudentEnrollment" en ON en.id=f."enrollmentId" AND en."schoolId"=f."schoolId" JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId" JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId" JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId" WHERE f."schoolId"=${scope.schoolId} AND en."academicYearId"=${scope.academicYearId} AND en.active AND st.status='ACTIVE' AND f.status IN ('OPEN','IN_PROGRESS') AND (${scope.syllabusId || null}::text IS NULL OR b."syllabusId"=${scope.syllabusId || null}) AND (${scope.branchId || null}::text IS NULL OR c."branchId"=${scope.branchId || null}) AND (${scope.classId || null}::text IS NULL OR en."classId"=${scope.classId || null}) AND (${scope.sectionId || null}::text IS NULL OR en."sectionId"=${scope.sectionId || null}))
 SELECT count(*)::int AS open,count(*) FILTER(WHERE "dueDate"<${asOf}::date)::int AS overdue,count(*) FILTER(WHERE "dueDate"=${asOf}::date)::int AS "dueToday",count(*) FILTER(WHERE "dueDate">${asOf}::date AND "dueDate"<=${asOf}::date+7)::int AS "dueNext7" FROM tasks`;
  return rows[0] ?? null;
}

export async function getOperationalIntelligence(scope:DecisionScope, permissions:OperationsPermissions) {
  const asOf=decisionSchoolDate();
  // Each module is independently authorized before a query is executed. Errors are not zero values.
  const [financeData, admissionsData, staffData, dailyData] = await Promise.all([
    permissions.finance ? finance(scope,asOf).catch(()=>null) : null,
    permissions.admissions && !scope.sectionId ? admissions(scope).catch(()=>null) : null,
    permissions.staff && !scope.syllabusId && !scope.branchId && !scope.classId && !scope.sectionId ? staff(scope).catch(()=>null) : null,
    permissions.daily ? daily(scope,asOf).catch(()=>null) : null,
  ]);
  return {asOf, finance:financeData, admissions:admissionsData, staff:staffData, daily:dailyData};
}
