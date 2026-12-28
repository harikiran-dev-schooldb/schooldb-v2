import "server-only";
import { prisma } from "@/lib/prisma";

export type DecisionScope = {
  schoolId: string; academicYearId: string; syllabusId?: string | null;
  branchId?: string | null; classId?: string | null;
  sectionId?: string | null; from: string; to: string;
};
export type ExamTrend = { id: string; name: string; date: string; completed: number; passed: number; pending: number };
export type DecisionEvidence = { trend: ExamTrend[]; compared: number; improving: number; declining: number };

// Fixed parameterized statement: user-controlled values are never interpolated into SQL text.
// Only call after checking the reports and learning entitlements for the current tenant.
export async function getDecisionEvidence(scope: DecisionScope): Promise<DecisionEvidence> {
  const rows = await prisma.$queryRaw<DecisionEvidence[]>`WITH exam_scope AS (
 SELECT id,name,"endDate" FROM "Exam"
 WHERE "schoolId"=${scope.schoolId} AND "academicYearId"=${scope.academicYearId} AND status='COMPLETED' AND active
 AND "endDate"::date BETWEEN ${scope.from}::date AND ${scope.to}::date
 ORDER BY "endDate" DESC,id DESC LIMIT 12
), enrollment_scope AS (
 SELECT en.id,en."classId",en."sectionId" FROM "StudentEnrollment" en
 JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
 JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
 JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
 WHERE en."schoolId"=${scope.schoolId} AND en."academicYearId"=${scope.academicYearId} AND (EXISTS (SELECT 1 FROM "AcademicYear" ay WHERE ay.id=en."academicYearId" AND ay."schoolId"=en."schoolId" AND ay."endDate"::date<CURRENT_DATE) OR (en.active AND st.status='ACTIVE'))
 AND (${scope.syllabusId || null}::text IS NULL OR b."syllabusId"=${scope.syllabusId || null})
 AND (${scope.branchId || null}::text IS NULL OR c."branchId"=${scope.branchId || null})
 AND (${scope.classId || null}::text IS NULL OR en."classId"=${scope.classId || null}) AND (${scope.sectionId || null}::text IS NULL OR en."sectionId"=${scope.sectionId || null})
), results AS (
 SELECT e.id AS exam_id,en.id AS enrollment_id,
 bool_or(m.id IS NULL OR (m.status='PRESENT' AND ((sc."assessmentType"='MARKS' AND m."marksObtained" IS NULL) OR (sc."assessmentType"='GRADE' AND nullif(btrim(m.grade),'') IS NULL)))) AS pending,
 bool_or(coalesce(m.status='ABSENT' OR (m.status='PRESENT' AND sc."assessmentType"='MARKS' AND m."marksObtained"<sc."passMarks"),false)) AS failed,
 sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status='PRESENT' THEN coalesce(m."marksObtained",0) ELSE 0 END) /
 nullif(sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status IN ('PRESENT','ABSENT') THEN sc."maxMarks" ELSE 0 END),0)*100 AS score
 FROM exam_scope e JOIN "ExamSchedule" sc ON sc."examId"=e.id AND sc."schoolId"=${scope.schoolId}
 JOIN enrollment_scope en ON en."classId"=sc."classId" AND (sc."sectionId" IS NULL OR sc."sectionId"=en."sectionId")
 LEFT JOIN "StudentExamMark" m ON m."examScheduleId"=sc.id AND m."studentEnrollmentId"=en.id AND m."schoolId"=${scope.schoolId}
 GROUP BY e.id,en.id
), trend AS (
 SELECT e.id,e.name,e."endDate",count(r.enrollment_id) FILTER(WHERE NOT r.pending)::int AS completed,
 count(r.enrollment_id) FILTER(WHERE NOT r.pending AND NOT r.failed)::int AS passed,
 count(r.enrollment_id) FILTER(WHERE r.pending)::int AS pending
 FROM exam_scope e LEFT JOIN results r ON r.exam_id=e.id GROUP BY e.id,e.name,e."endDate"
), endpoints AS (
 SELECT (SELECT id FROM trend WHERE completed>0 ORDER BY "endDate",id LIMIT 1) first_id,
 (SELECT id FROM trend WHERE completed>0 ORDER BY "endDate" DESC,id DESC LIMIT 1) last_id
), pairs AS (
 SELECT a.score AS first_score,b.score AS last_score FROM endpoints ep JOIN results a ON a.exam_id=ep.first_id JOIN results b ON b.exam_id=ep.last_id AND a.enrollment_id=b.enrollment_id
 WHERE ep.first_id<>ep.last_id AND NOT a.pending AND NOT b.pending AND a.score IS NOT NULL AND b.score IS NOT NULL
)
SELECT coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'date',"endDate"::date,'completed',completed,'passed',passed,'pending',pending) ORDER BY "endDate",id) FROM trend),'[]'::jsonb) AS trend,
 (SELECT count(*)::int FROM pairs) AS compared,
 (SELECT count(*)::int FROM pairs WHERE last_score-first_score>=5) AS improving,
 (SELECT count(*)::int FROM pairs WHERE last_score-first_score<=-5) AS declining`;
  return rows[0] ?? { trend: [], compared: 0, improving: 0, declining: 0 };
}
