import type {SqlQuery} from "./queries";
/** Aggregate-only, read-only integrity checks. No names, contact details or automatic repair. */
export async function enrollmentIntegrity(query:SqlQuery,schoolId:string){
 const rows=await query<{placement:number;promotion:number;missing:number}[]>`
 SELECT
 (SELECT count(*)::int FROM "StudentEnrollment" e
 JOIN "Section" sec ON sec.id=e."sectionId"
 JOIN "Class" c ON c.id=e."classId"
 JOIN "AcademicYear" y ON y.id=e."academicYearId"
 JOIN "Student" st ON st.id=e."studentId"
 WHERE e."schoolId"=${schoolId} AND (sec."classId"<>e."classId" OR c."schoolId"<>e."schoolId" OR y."schoolId"<>e."schoolId" OR st."schoolId"<>e."schoolId")) AS placement,
 (SELECT count(*)::int FROM "StudentEnrollment" e JOIN "StudentEnrollment" prior ON prior.id=e."promotedFromId"
 JOIN "AcademicYear" y ON y.id=e."academicYearId" JOIN "AcademicYear" py ON py.id=prior."academicYearId"
 WHERE e."schoolId"=${schoolId} AND (prior."schoolId"<>e."schoolId" OR prior."studentId"<>e."studentId" OR py."startDate">=y."startDate")) AS promotion,
 (SELECT count(*)::int FROM "Student" st WHERE st."schoolId"=${schoolId} AND st.status='ACTIVE'
 AND EXISTS(SELECT 1 FROM "AcademicYear" y WHERE y."schoolId"=st."schoolId" AND y.active)
 AND NOT EXISTS(SELECT 1 FROM "StudentEnrollment" e JOIN "AcademicYear" y ON y.id=e."academicYearId" AND y."schoolId"=e."schoolId" WHERE e."studentId"=st.id AND e."schoolId"=st."schoolId" AND e.active AND y.active)) AS missing
 `;
 if(!rows[0])throw Error("Enrollment evidence unavailable");
 return rows[0];
}
export async function examIntegrity(query:SqlQuery,schoolId:string){
 const rows=await query<{count:number}[]>`
 SELECT count(*)::int AS count FROM "StudentExamMark" m
 JOIN "StudentEnrollment" en ON en.id=m."studentEnrollmentId"
 JOIN "ExamSchedule" sc ON sc.id=m."examScheduleId"
 JOIN "Exam" ex ON ex.id=sc."examId"
 WHERE m."schoolId"=${schoolId} AND (en."schoolId"<>m."schoolId" OR sc."schoolId"<>m."schoolId" OR ex."schoolId"<>m."schoolId"
 OR en."academicYearId"<>ex."academicYearId" OR en."classId"<>sc."classId" OR (sc."sectionId" IS NOT NULL AND sc."sectionId"<>en."sectionId")
 OR (m.status='PRESENT' AND sc."assessmentType"='MARKS' AND m."marksObtained" IS NOT NULL AND (m."marksObtained"<0 OR m."marksObtained">sc."maxMarks")))
 `;
 if(!rows[0])throw Error("Exam evidence unavailable");
 return rows[0].count;
}
