// Generates an additive, transaction-only dataset for the verified Neon /demo school.
// Run with `node scripts/expand-demo-2000.mjs` to review SQL; no database is contacted.
// The same statements must be tested on a production branch before production execution.
const school = "cmupk1zbt000004jsncq7mr0n";
const year = "cmupk35ro000304jsrua4i3ss";
const key = (id) => `'demo2000-' || md5(m.n::text || ':' || ${id})`;
const statements = [
  `SET LOCAL statement_timeout = '180s'`,
  `SELECT pg_advisory_xact_lock(hashtext('schooldb:demo:expand-2000'))`,
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM "School" WHERE id='${school}' AND slug='demo') THEN RAISE EXCEPTION 'School target mismatch'; END IF;
    IF (SELECT count(*) FROM "Student" WHERE "schoolId"='${school}') <> 626 THEN RAISE EXCEPTION 'Expected 626 existing students'; END IF;
    IF (SELECT count(*) FROM "StudentEnrollment" e JOIN "Student" s ON s.id=e."studentId" WHERE e."schoolId"='${school}' AND e."academicYearId"='${year}' AND e.active AND s.status='ACTIVE') <> 500 THEN RAISE EXCEPTION 'Expected 500 active current-year students'; END IF;
    IF EXISTS (SELECT 1 FROM "Student" WHERE id LIKE 'demo2000-%') THEN RAISE EXCEPTION 'Expansion already exists'; END IF;
  END $$`,
  `CREATE TEMP TABLE demo_expansion ON COMMIT DROP AS
    WITH templates AS (
      SELECT e.*, row_number() OVER (ORDER BY e."classId",e."sectionId",e.id) rn
      FROM "StudentEnrollment" e JOIN "Student" s ON s.id=e."studentId"
      WHERE e."schoolId"='${school}' AND e."academicYearId"='${year}' AND e.active AND s.status='ACTIVE'
    ), expanded AS (
      SELECT n, t.id source_enrollment,t."studentId" source_student,t."classId",t."sectionId",
        'demo2000-st-' || lpad(n::text,4,'0') student_id,
        'demo2000-en-' || lpad(n::text,4,'0') enrollment_id
      FROM generate_series(1,1500) n JOIN templates t ON t.rn=((n-1)%500)+1
    ) SELECT x.*, (SELECT coalesce(max(e."rollNo"),0) FROM "StudentEnrollment" e
       WHERE e."academicYearId"='${year}' AND e."classId"=x."classId" AND e."sectionId"=x."sectionId")
       + row_number() OVER (PARTITION BY x."classId",x."sectionId" ORDER BY n) roll_no FROM expanded x`,
  `INSERT INTO "Student" (id,"schoolId","admissionNo","fullName",gender,dob,"joinedDate",status,remarks,"whatsappOptIn","updatedAt")
    SELECT m.student_id,'${school}','DEMO2000-' || lpad(m.n::text,4,'0'),
      (ARRAY['Aarav','Diya','Ishaan','Ananya','Vihaan','Kavya','Arjun','Meera','Rohan','Nisha'])[1+((m.n-1)%10)] || ' Demo ' || lpad(m.n::text,4,'0'),
      s.gender,s.dob,'2026-04-01','ACTIVE','Fictional demo expansion: demo-2000-20261229. No real contact or identity information.',false,now()
    FROM demo_expansion m JOIN "Student" s ON s.id=m.source_student`,
  `INSERT INTO "StudentEnrollment" (id,"schoolId","studentId","academicYearId","classId","sectionId","rollNo","admissionDate",active,"updatedAt")
    SELECT enrollment_id,'${school}',student_id,'${year}',"classId","sectionId",roll_no,'2026-04-01',true,now() FROM demo_expansion`,
];

// Clone relational academic/financial templates, replacing every student-owned key.
// Shared plans, schedules, sessions, subjects, houses and classes remain shared.
function clone(table, joins, changes, filter = "true") {
  const overrides = Object.entries({ id: key("r.id"), ...changes })
    .flatMap(([name, value]) => [`'${name}'`, value]).join(",");
  statements.push(`INSERT INTO "${table}" SELECT c.* FROM demo_expansion m ${joins}
    CROSS JOIN LATERAL jsonb_populate_record(NULL::"${table}",to_jsonb(r) || jsonb_build_object(${overrides})) c WHERE ${filter}`);
}
clone("StudentFee", `JOIN "StudentFee" r ON r."studentEnrollmentId"=m.source_enrollment`, {studentEnrollmentId:"m.enrollment_id"});
clone("StudentFeeItem", `JOIN "StudentFee" f ON f."studentEnrollmentId"=m.source_enrollment JOIN "StudentFeeItem" r ON r."studentFeeId"=f.id`, {studentFeeId:key("f.id")});
clone("StudentFeeInstallment", `JOIN "StudentFee" f ON f."studentEnrollmentId"=m.source_enrollment JOIN "StudentFeeItem" fi ON fi."studentFeeId"=f.id JOIN "StudentFeeInstallment" r ON r."studentFeeItemId"=fi.id`, {studentFeeItemId:key("fi.id")});
clone("FeePayment", `JOIN "FeePayment" r ON r."studentEnrollmentId"=m.source_enrollment`, {
  studentEnrollmentId:"m.enrollment_id",receiptNo:"'DEMO2000-' || m.n::text || '-' || md5(r.id)",
  receiptContext:"NULL",referenceNo:"NULL",remarks:"'Fictional demo payment; no money moved.'",voidedBy:"NULL"
});
clone("FeePaymentAllocation", `JOIN "FeePayment" p ON p."studentEnrollmentId"=m.source_enrollment JOIN "FeePaymentAllocation" r ON r."paymentId"=p.id`, {paymentId:key("p.id"),studentFeeInstallmentId:key('r."studentFeeInstallmentId"')});
clone("Attendance", `JOIN "Attendance" r ON r."studentId"=m.source_student JOIN "AttendanceSession" sess ON sess.id=r."sessionId"`, {studentId:"m.student_id",remarks:"'Fictional demo attendance.'"},`sess."academicYearId"='${year}'`);
clone("StudentExamMark", `JOIN "StudentExamMark" r ON r."studentEnrollmentId"=m.source_enrollment`, {studentEnrollmentId:"m.enrollment_id",remarks:"'Fictional demo exam result.'"});
clone("StudentHouse", `JOIN "StudentHouse" r ON r."studentEnrollmentId"=m.source_enrollment`, {studentId:"m.student_id",studentEnrollmentId:"m.enrollment_id"});

statements.push(`DO $$ BEGIN
  IF (SELECT count(*) FROM "Student" WHERE "schoolId"='${school}' AND status='ACTIVE') <> 2000 THEN RAISE EXCEPTION 'Active student target failed'; END IF;
  IF EXISTS (SELECT 1 FROM demo_expansion m WHERE
    NOT EXISTS (SELECT 1 FROM "Attendance" a WHERE a."studentId"=m.student_id) OR
    NOT EXISTS (SELECT 1 FROM "StudentFee" f WHERE f."studentEnrollmentId"=m.enrollment_id) OR
    NOT EXISTS (SELECT 1 FROM "StudentExamMark" r WHERE r."studentEnrollmentId"=m.enrollment_id)
  ) THEN RAISE EXCEPTION 'Missing linked demo data'; END IF;
END $$`);

export { statements };
if (process.argv.includes("--json")) console.log(JSON.stringify(statements));
else console.log(`BEGIN;\n${statements.join(';\n\n')};\nCOMMIT;`);
