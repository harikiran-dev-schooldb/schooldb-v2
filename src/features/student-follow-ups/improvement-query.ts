import { comparablePercentage, type ImprovementEvidence } from "./improvement-metrics.ts";
import type { SqlQuery } from "../unified-operations/queries.ts";

export type Scope = {schoolId: string; academicYearId?: string | null; syllabusId?: string | null; branchId?: string | null; classId?: string | null; sectionId?: string | null; enrollmentId?: string | null; teacherId?: string | null};
type Row = Omit<ImprovementEvidence, "baseline" | "reassessment"> & {
  baselineMarks: number | null; baselineMax: number | null; reassessmentMarks: number | null; reassessmentMax: number | null;
};

// Latest subsequent completed same-subject exam after plan creation, including
// missing or absent marks (no cherry-picking an older successful result).
export async function readImprovementEvidence(query:SqlQuery,scope: Scope) {
  const {schoolId, academicYearId = null, syllabusId = null, branchId = null, classId = null, sectionId = null, enrollmentId = null, teacherId = null} = scope;
  const rows = await query<Row[]>`
    SELECT f.id, sub.name AS subject, f."improvementTarget" AS target,
      f.status::text AS status, (f."parentContactedAt" IS NOT NULL) AS "parentContacted",
      CASE WHEN bm.status='PRESENT' THEN bm."marksObtained"::float8 END AS "baselineMarks",
      bs."maxMarks"::float8 AS "baselineMax",
      CASE WHEN latest.mark_status='PRESENT' THEN latest.marks END AS "reassessmentMarks",
      latest.maximum AS "reassessmentMax", latest.exam_name AS "reassessmentExam"
    FROM "StudentFollowUp" f
    JOIN "StudentEnrollment" en ON en.id=f."enrollmentId" AND en."schoolId"=f."schoolId"
    JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
    JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
    JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
    JOIN "Teacher" t ON t.id=f."teacherId" AND t."schoolId"=f."schoolId"
    JOIN "ExamSchedule" bs ON bs.id=f."improvementScheduleId" AND bs."schoolId"=f."schoolId"
      AND bs."examId"=f."examId" AND bs."classId"=en."classId" AND (bs."sectionId" IS NULL OR bs."sectionId"=en."sectionId")
    JOIN "Exam" be ON be.id=bs."examId" AND be."schoolId"=f."schoolId" AND be."academicYearId"=en."academicYearId"
    JOIN "Subject" sub ON sub.id=bs."subjectId" AND sub."schoolId"=f."schoolId"
    LEFT JOIN "StudentExamMark" bm ON bm."examScheduleId"=bs.id AND bm."studentEnrollmentId"=en.id AND bm."schoolId"=f."schoolId"
    LEFT JOIN LATERAL (
      SELECT re.name AS exam_name, rm.status AS mark_status, rm."marksObtained"::float8 AS marks, rs."maxMarks"::float8 AS maximum
      FROM "ExamSchedule" rs JOIN "Exam" re ON re.id=rs."examId" AND re."schoolId"=f."schoolId"
      LEFT JOIN "StudentExamMark" rm ON rm."examScheduleId"=rs.id AND rm."studentEnrollmentId"=en.id AND rm."schoolId"=f."schoolId"
      WHERE rs."schoolId"=f."schoolId" AND re."academicYearId"=en."academicYearId" AND re.status='COMPLETED' AND re.active
        AND rs."classId"=en."classId" AND (rs."sectionId" IS NULL OR rs."sectionId"=en."sectionId")
        AND rs."subjectId"=bs."subjectId" AND rs."assessmentType"='MARKS' AND re.id<>be.id
        AND rs."examDate">bs."examDate" AND rs."examDate">(f."improvementStartedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date
      ORDER BY rs."examDate" DESC, (rs."sectionId" IS NOT NULL) DESC, rs.id DESC LIMIT 1
    ) latest ON true
    WHERE f."schoolId"=${schoolId} AND f.source='EXAM_FAILURE'
      AND f."improvementTarget" IS NOT NULL AND f."improvementStartedAt" IS NOT NULL
      AND en.active AND st.status='ACTIVE' AND be.status='COMPLETED' AND be.active AND bs."assessmentType"='MARKS'
      AND (${academicYearId}::text IS NULL OR en."academicYearId"=${academicYearId})
      AND (${syllabusId || null}::text IS NULL OR b."syllabusId"=${syllabusId || null})
      AND (${branchId || null}::text IS NULL OR c."branchId"=${branchId || null})
      AND (${classId}::text IS NULL OR en."classId"=${classId})
      AND (${sectionId}::text IS NULL OR en."sectionId"=${sectionId})
      AND (${enrollmentId}::text IS NULL OR en.id=${enrollmentId})
      AND (${teacherId}::text IS NULL OR (f."teacherId"=${teacherId} AND t.active AND t."resultAccess" AND (
        EXISTS (SELECT 1 FROM "TeacherAllocation" a WHERE a."schoolId"=f."schoolId" AND a."teacherId"=t.id AND a.active
          AND a."academicYearId"=en."academicYearId" AND a."classId"=en."classId" AND a."sectionId"=en."sectionId" AND a."subjectId"=bs."subjectId")
        OR EXISTS (SELECT 1 FROM "ClassTeacherAssignment" a WHERE a."schoolId"=f."schoolId" AND a."teacherId"=t.id AND a.active
          AND a."academicYearId"=en."academicYearId" AND a."classId"=en."classId" AND a."sectionId"=en."sectionId")
      )))
    ORDER BY f."dueDate", f.id
  `;
  return rows.map(({baselineMarks, baselineMax, reassessmentMarks, reassessmentMax, ...row}) => ({
    ...row, baseline: comparablePercentage(baselineMarks, baselineMax), reassessment: comparablePercentage(reassessmentMarks, reassessmentMax),
  }));
}

