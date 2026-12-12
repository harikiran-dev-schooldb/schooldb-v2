import "server-only";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed, type RouteAccessConfig } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";
import { getImprovementEvidence } from "@/features/student-follow-ups/improvement-evidence";
import { dateWindow, prioritizeSignals, type ActionSignal } from "./core";

type Actor = {schoolId:string;role:string;customPermissionsEnabled:boolean;permissions:string[];school:RouteAccessConfig & {slug:string}};
type Finance = {receipts:number;collected:number;allocationReview:number;gatewayReview:number;unlinkedPaidOrders:number};
const admins=["SUPER_ADMIN","SCHOOL_ADMIN"];
const read=(actor:Actor,route:string,module:StaffPermissionModule)=>isRouteAllowed(actor.school,route)&&isMemberRouteAllowed(actor,route)&&hasModuleAccess(actor,module,"VIEW");

async function financialEvidence(schoolId:string,day:string):Promise<Finance> {
  // Receipt totals are posted SUCCESS receipts, not bank settlements.
  // An allocation difference is a review signal, never an automatic correction.
  const rows=await prisma.$queryRaw<Finance[]>`
    WITH receipts AS (
      SELECT p.id,p.amount,p."paymentDate",p."studentEnrollmentId"
      FROM "FeePayment" p JOIN "StudentEnrollment" en ON en.id=p."studentEnrollmentId" AND en."schoolId"=p."schoolId"
      WHERE p."schoolId"=${schoolId} AND p.status='SUCCESS'
    ), allocations AS (
      SELECT r.id,r.amount,coalesce(sum(a.amount) FILTER(WHERE f."schoolId"=${schoolId} AND f."studentEnrollmentId"=r."studentEnrollmentId"),0) AS allocated
      FROM receipts r LEFT JOIN "FeePaymentAllocation" a ON a."paymentId"=r.id
      LEFT JOIN "StudentFeeInstallment" i ON i.id=a."studentFeeInstallmentId"
      LEFT JOIN "StudentFeeItem" fi ON fi.id=i."studentFeeItemId"
      LEFT JOIN "StudentFee" f ON f.id=fi."studentFeeId" GROUP BY r.id,r.amount
    )
    SELECT (SELECT count(*)::int FROM receipts WHERE "paymentDate"=${day}::date) AS receipts,
      (SELECT coalesce(sum(amount),0)::float8 FROM receipts WHERE "paymentDate"=${day}::date) AS collected,
      (SELECT count(*)::int FROM allocations WHERE amount<>allocated) AS "allocationReview",
      (SELECT count(*)::int FROM "CashfreePaymentOrder" o WHERE o."schoolId"=${schoolId} AND o.status='REVIEW_REQUIRED') AS "gatewayReview",
      (SELECT count(*)::int FROM "CashfreePaymentOrder" o LEFT JOIN "FeePayment" p ON p.id=o."feePaymentId" AND p."schoolId"=o."schoolId" AND p."studentEnrollmentId"=o."studentEnrollmentId"
        WHERE o."schoolId"=${schoolId} AND o.status='PAID' AND p.id IS NULL) AS "unlinkedPaidOrders"
  `;
  return rows[0] ?? {receipts:0,collected:0,allocationReview:0,gatewayReview:0,unlinkedPaidOrders:0};
}

async function repeatedFailures(schoolId:string,day:string) {
  // Latest two distinct applicable, completed exams per active enrollment;
  // missing entries disqualify either exam, not silently counted as failures.
  const rows=await prisma.$queryRaw<{count:number}[]>`
    WITH active_enrollments AS (
      SELECT en.id,en."academicYearId",en."classId",en."sectionId" FROM "StudentEnrollment" en
      JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
      JOIN "AcademicYear" ay ON ay.id=en."academicYearId" AND ay."schoolId"=en."schoolId"
      WHERE en."schoolId"=${schoolId} AND en.active AND ay.active AND st.status='ACTIVE'
    ), latest AS (
      SELECT en.id AS enrollment_id, e.id AS exam_id, en."classId",en."sectionId"
      FROM active_enrollments en JOIN LATERAL (
        SELECT e.id FROM "Exam" e WHERE e."schoolId"=${schoolId} AND e."academicYearId"=en."academicYearId"
          AND e.status='COMPLETED' AND e.active AND e."endDate"::date<=${day}::date
          AND EXISTS(SELECT 1 FROM "ExamSchedule" s WHERE s."schoolId"=e."schoolId" AND s."examId"=e.id AND s."classId"=en."classId" AND (s."sectionId" IS NULL OR s."sectionId"=en."sectionId"))
        ORDER BY e."endDate" DESC,e.id DESC LIMIT 2
      ) e ON true
    ), results AS (
      SELECT l.enrollment_id,l.exam_id,
        bool_or(m.id IS NULL OR (m.status='PRESENT' AND ((s."assessmentType"='MARKS' AND m."marksObtained" IS NULL) OR (s."assessmentType"='GRADE' AND nullif(btrim(m.grade),'') IS NULL)))) AS pending,
        bool_or(coalesce(m.status='ABSENT' OR (m.status='PRESENT' AND s."assessmentType"='MARKS' AND m."marksObtained"<s."passMarks"),false)) AS failed
      FROM latest l JOIN "ExamSchedule" s ON s."examId"=l.exam_id AND s."schoolId"=${schoolId} AND s."classId"=l."classId" AND (s."sectionId" IS NULL OR s."sectionId"=l."sectionId")
      LEFT JOIN "StudentExamMark" m ON m."examScheduleId"=s.id AND m."studentEnrollmentId"=l.enrollment_id AND m."schoolId"=${schoolId}
      GROUP BY l.enrollment_id,l.exam_id
    ), repeated AS (
      SELECT enrollment_id FROM results GROUP BY enrollment_id HAVING count(*)=2 AND bool_and(NOT pending AND failed)
    )
    SELECT count(*)::int AS count FROM repeated r WHERE NOT EXISTS (
      SELECT 1 FROM "StudentFollowUp" f WHERE f."schoolId"=${schoolId} AND f."enrollmentId"=r.enrollment_id AND f.source='EXAM_FAILURE' AND f.status IN ('OPEN','IN_PROGRESS')
    )
  `;
  return rows[0]?.count ?? 0;
}

export async function getUnifiedOperations(actor:Actor) {
  const {schoolId}=actor;
  const {day,date}=dateWindow();
  const isAdmin=admins.includes(actor.role);
  const tasks:Promise<ActionSignal>[]=[];
  function signal(key:string,label:string,route:string,severity:ActionSignal["severity"],description:string,load:()=>Promise<number>) {
    tasks.push(load().then(count=>({key,label,route,severity,description,count})).catch(()=>({key,label,route,severity,description,count:null})));
  }
  const academic=isAdmin&&read(actor,"student-follow-ups","LEARNING")&&read(actor,"failures","LEARNING")&&read(actor,"exams","LEARNING");
  const financeAllowed=actor.role!=="TEACHER"&&read(actor,"fees/payments","FEES")&&read(actor,"fees/collection","FEES");
  const finance=financeAllowed?financialEvidence(schoolId,day).catch(()=>null):Promise.resolve(null);
  if(academic) {
    signal("repeat","Repeated exam failures without open support","failures","attention","Latest two applicable completed exams failed; review before assigning a teacher.",()=>repeatedFailures(schoolId,day));
    signal("overdue-learning","Overdue academic follow-ups","student-follow-ups","urgent","Open academic support beyond the review date.",()=>prisma.studentFollowUp.count({where:{schoolId,source:"EXAM_FAILURE",status:{in:["OPEN","IN_PROGRESS"]},dueDate:{lt:date},enrollment:{schoolId,active:true,academicYear:{schoolId,active:true},student:{schoolId,status:"ACTIVE"}},teacher:{schoolId}}}));
    signal("review-learning","Open measured plans awaiting reassessment","student-follow-ups","attention","Learning plans without a comparable later score; review dates and assessment evidence.",async()=>{
      const year=await prisma.academicYear.findFirst({where:{schoolId,active:true},orderBy:{startDate:"desc"},select:{id:true}});
      if(!year)return 0;
      return (await getImprovementEvidence({schoolId,academicYearId:year.id})).filter(p=>p.status!=="COMPLETED"&&(p.baseline===null||p.reassessment===null)).length;
    });
  }
  if(financeAllowed) {
    signal("allocation","Receipt allocations to review","fees/payments","urgent","Successful receipt total differs from its same-enrollment allocations. Do not auto-adjust.",async()=>{const f=await finance;if(!f)throw Error("unavailable");return f.allocationReview;});
    signal("gateway","Gateway orders requiring review","fees/collection","urgent","Provider review-required orders or paid orders missing a matching ledger receipt.",async()=>{const f=await finance;if(!f)throw Error("unavailable");return f.gatewayReview+f.unlinkedPaidOrders;});
  }
  if(actor.role!=="TEACHER"&&read(actor,"fees/upi-verification","FEES")) signal("upi","UPI submissions awaiting verification","fees/upi-verification","attention","Review before posting receipts.",()=>prisma.directUpiPaymentSubmission.count({where:{schoolId,status:"PENDING",studentEnrollment:{schoolId,student:{schoolId,status:"ACTIVE"}}}}));
  if(actor.role!=="TEACHER"&&read(actor,"admissions","ADMISSIONS")&&read(actor,"admissions/reviews","ADMISSIONS")) signal("admissions","Admission applications awaiting review","admissions","attention","Submitted or under-review applications.",()=>prisma.admissionApplication.count({where:{schoolId,status:{in:["SUBMITTED","UNDER_REVIEW"]}}}));
  if(isAdmin&&read(actor,"automations","COMMUNICATION")) {
    signal("approval","Automation actions awaiting approval","automations","attention","Review each rule before releasing actions.",()=>prisma.automationAction.count({where:{schoolId,status:"PENDING_APPROVAL",rule:{schoolId}}}));
    signal("failed-delivery","Automation delivery errors","automations","urgent","Review failed delivery attempts and provider status.",()=>prisma.automationAction.count({where:{schoolId,status:"FAILED",rule:{schoolId}}}));
  }
  const [signals,financeData]=await Promise.all([Promise.all(tasks),finance]);
  return {schoolSlug:actor.school.slug,asOf:day,signals:prioritizeSignals(signals),finance:financeData,financeAllowed};
}
