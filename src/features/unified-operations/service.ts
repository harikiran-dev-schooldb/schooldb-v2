import "server-only";
import { prisma } from "@/lib/prisma";
import { unifiedPermissions, type UnifiedActor } from "./access-policy";
import { financialEvidence, repeatedFailures, type SqlQuery } from "./queries";
import { getImprovementEvidence } from "@/features/student-follow-ups/improvement-evidence";
import { dateWindow, prioritizeSignals, summarizeReviewChecks, type ActionSignal } from "./core";
import { enrollmentIntegrity, examIntegrity } from "./integrity";

const query:SqlQuery = <T>(strings:TemplateStringsArray,...values:unknown[])=>prisma.$queryRaw<T>(strings,...values);

export async function getUnifiedOperations(actor:UnifiedActor) {
  const {schoolId}=actor;
  const {day,date}=dateWindow();
  const permissions=unifiedPermissions(actor);
  const tasks:Promise<ActionSignal>[]=[];
  function signal(key:string,label:string,route:string,severity:ActionSignal["severity"],description:string,load:()=>Promise<number>) {
    tasks.push(load().then(count=>({key,label,route,severity,description,count})).catch(()=>({key,label,route,severity,description,count:null})));
  }
  const {academic,finance:financeAllowed}=permissions;
  const finance=financeAllowed?financialEvidence(query,schoolId,day).catch(()=>null):Promise.resolve(null);
  if(academic) {
    signal("repeat","Repeated exam failures without open support","exams","attention","Latest two applicable completed exams failed; review before assigning a teacher.",()=>repeatedFailures(query,schoolId,day));
    signal("overdue-learning","Overdue academic follow-ups","student-follow-ups","urgent","Open academic support beyond the review date.",()=>prisma.studentFollowUp.count({where:{schoolId,source:"EXAM_FAILURE",status:{in:["OPEN","IN_PROGRESS"]},dueDate:{lt:date},enrollment:{schoolId,active:true,academicYear:{schoolId,active:true},student:{schoolId,status:"ACTIVE"}},teacher:{schoolId}}}));
    signal("review-learning","Open measured plans awaiting reassessment","student-follow-ups","attention","Learning plans without a comparable later score; review dates and assessment evidence.",async()=>{
      const year=await prisma.academicYear.findFirst({where:{schoolId,active:true},orderBy:{startDate:"desc"},select:{id:true}});
      if(!year)return 0;
      return (await getImprovementEvidence({schoolId,academicYearId:year.id})).filter(p=>p.status!=="COMPLETED"&&(p.baseline===null||p.reassessment===null)).length;
    });
  }
  if(permissions.attendance) {
    signal("overdue-attendance","Overdue attendance follow-ups","student-follow-ups","urgent","Open attendance interventions past their review date. Review with the assigned teacher.",()=>prisma.studentFollowUp.count({where:{schoolId,source:"LOW_ATTENDANCE",status:{in:["OPEN","IN_PROGRESS"]},dueDate:{lt:date},enrollment:{schoolId,active:true,academicYear:{schoolId,active:true},student:{schoolId,status:"ACTIVE"}},teacher:{schoolId}}}));
  }
  if(permissions.enrollmentIntegrity){
    const evidence=enrollmentIntegrity(query,schoolId);
    signal("enrollment-placement","Enrollment placement inconsistencies","students","urgent","Class, section or school relationship needs review. Includes historical enrollments.",async()=> (await evidence).placement);
    signal("promotion-link","Promotion links requiring review","students","urgent","Linked prior enrollment belongs to another student, school or non-earlier year. No automatic repair.",async()=> (await evidence).promotion);
    signal("missing-enrollment","Active students without current enrollment","students","attention","Review admission or enrollment before taking attendance or assigning fees.",async()=> (await evidence).missing);
  }
  if(permissions.examIntegrity)signal("exam-integrity","Exam mark integrity exceptions","exams","urgent","Out-of-range marks or mismatched enrollment, class, section or academic year. Includes historical marks.",()=>examIntegrity(query,schoolId));
  if(financeAllowed) {
    signal("allocation","Receipt allocations to review","fees/payments","urgent","Successful receipt total differs from its same-enrollment allocations. Do not auto-adjust.",async()=>{const f=await finance;if(!f)throw Error("unavailable");return f.allocationReview;});
    signal("gateway","Gateway orders requiring review","fees/collection","urgent","Provider review-required orders or paid orders missing a matching ledger receipt.",async()=>{const f=await finance;if(!f)throw Error("unavailable");return f.gatewayReview+f.unlinkedPaidOrders;});
  }
  if(permissions.upi) signal("upi","UPI submissions awaiting verification","fees/upi-verification","attention","Review before posting receipts.",()=>prisma.directUpiPaymentSubmission.count({where:{schoolId,status:"PENDING",studentEnrollment:{schoolId,student:{schoolId,status:"ACTIVE"}}}}));
  if(permissions.admissions) signal("admissions","Admission applications awaiting review","admissions","attention","Submitted or under-review applications.",()=>prisma.admissionApplication.count({where:{schoolId,status:{in:["SUBMITTED","UNDER_REVIEW"]}}}));
  if(permissions.automation) {
    signal("approval","Automation actions awaiting approval","automations","attention","Review each rule before releasing actions.",()=>prisma.automationAction.count({where:{schoolId,status:"PENDING_APPROVAL",rule:{schoolId}}}));
    signal("failed-delivery","Automation delivery errors","automations","urgent","Review failed delivery attempts and provider status.",()=>prisma.automationAction.count({where:{schoolId,status:"FAILED",rule:{schoolId}}}));
  }
  const [signals,financeData]=await Promise.all([Promise.all(tasks),finance]);
  return {schoolSlug:actor.school.slug,asOf:day,signals:prioritizeSignals(signals),reviewSummary:summarizeReviewChecks(signals),finance:financeData,financeAllowed};
}
