import "server-only";
import {prisma} from "@/lib/prisma";
import {matchSubjectEvidence,type ScoreEvidence} from "./student-journey-core";
type EvidenceRow=ScoreEvidence&{enrollmentId:string};
export async function getStudentJourney(schoolId:string,studentId:string,selectedYearId:string){
 const enrollments=await prisma.studentEnrollment.findMany({where:{schoolId,studentId,student:{schoolId}},orderBy:{academicYear:{startDate:"desc"}},select:{id:true,active:true,promotedFromId:true,academicYear:{select:{id:true,name:true,startDate:true,endDate:true}},class:{select:{name:true}},section:{select:{name:true}}}});
 const selected=enrollments.find(e=>e.academicYear.id===selectedYearId);
 if(!selected)return null;
 const previous=enrollments.find(e=>e.academicYear.endDate<selected.academicYear.startDate);
 const evidence=previous?await prisma.$queryRaw<EvidenceRow[]>`
 SELECT en.id AS "enrollmentId",sub.id AS "subjectId",sub.name AS "subjectName",ex.name AS "examName",m."marksObtained"::float8 AS obtained,sc."maxMarks"::float8 AS maximum
 FROM "StudentExamMark" m JOIN "StudentEnrollment" en ON en.id=m."studentEnrollmentId" AND en."schoolId"=m."schoolId"
 JOIN "ExamSchedule" sc ON sc.id=m."examScheduleId" AND sc."schoolId"=m."schoolId" AND sc."classId"=en."classId" AND (sc."sectionId" IS NULL OR sc."sectionId"=en."sectionId")
 JOIN "Exam" ex ON ex.id=sc."examId" AND ex."schoolId"=en."schoolId" AND ex."academicYearId"=en."academicYearId"
 JOIN "Subject" sub ON sub.id=sc."subjectId" AND sub."schoolId"=en."schoolId"
 WHERE en."schoolId"=${schoolId} AND en."studentId"=${studentId} AND en.id IN (${selected.id},${previous.id}) AND ex.status='COMPLETED' AND ex.active AND sc."assessmentType"='MARKS' AND m.status='PRESENT' AND m."marksObtained" IS NOT NULL AND sc."maxMarks">0
 `: [];
 const subjects=previous?matchSubjectEvidence(evidence.filter(e=>e.enrollmentId===previous.id),evidence.filter(e=>e.enrollmentId===selected.id)):[];
 return {years:enrollments.map(e=>({id:e.academicYear.id,name:e.academicYear.name,className:e.class.name,sectionName:e.section.name,active:e.active,promotionLinked:Boolean(e.promotedFromId)})),selected:selected.academicYear.name,previous:previous?.academicYear.name??null,subjects};
}
