export type SqlQuery = <T>(strings:TemplateStringsArray,...values:unknown[])=>Promise<T>;
export type Finance = {receipts:number;collected:number;allocationReview:number;gatewayReview:number;unlinkedPaidOrders:number};

export async function financialEvidence(query:SqlQuery,schoolId:string,day:string):Promise<Finance> {
  // Receipt totals are posted SUCCESS receipts, not bank settlements.
  // An allocation difference is a review signal, never an automatic correction.
  const rows=await query<Finance[]>`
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

export async function repeatedFailures(query:SqlQuery,schoolId:string,day:string) {
  // Latest two distinct applicable, completed exams per active enrollment;
  // missing entries disqualify either exam, not silently counted as failures.
  const rows=await query<{count:number}[]>`
    WITH active_enrollments AS (
      SELECT en.id,en."academicYearId",en."classId",en."sectionId" FROM "StudentEnrollment" en
      JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
      JOIN "AcademicYear" ay ON ay.id=en."academicYearId" AND ay."schoolId"=en."schoolId"
      WHERE en."schoolId"=${schoolId} AND en.active AND ay.active AND st.status='ACTIVE'
    ), placements AS (
      SELECT DISTINCT "academicYearId","classId","sectionId" FROM active_enrollments
    ), placement_exams AS (
      SELECT p.*,e.id AS exam_id FROM placements p JOIN LATERAL (
        SELECT e.id FROM "Exam" e WHERE e."schoolId"=${schoolId} AND e."academicYearId"=p."academicYearId"
          AND e.status='COMPLETED' AND e.active AND e."endDate"::date<=${day}::date
          AND EXISTS(SELECT 1 FROM "ExamSchedule" s WHERE s."schoolId"=e."schoolId" AND s."examId"=e.id AND s."classId"=p."classId" AND (s."sectionId" IS NULL OR s."sectionId"=p."sectionId"))
        ORDER BY e."endDate" DESC,e.id DESC LIMIT 2
      ) e ON true
    ), latest AS (
      SELECT en.id AS enrollment_id,p.exam_id,en."classId",en."sectionId"
      FROM active_enrollments en JOIN placement_exams p USING ("academicYearId","classId","sectionId")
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

