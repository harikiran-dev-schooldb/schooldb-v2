import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changeStudentStatusSchema } from "../src/features/students/schemas/change-status.schema.ts";

test("admission cancellation requires an inactive status and nonblank bounded reason", () => {
  assert.equal(changeStudentStatusSchema.safeParse({ status: "ACTIVE", admissionCancellation: true, remarks: "Reason" }).success, false);
  assert.equal(changeStudentStatusSchema.safeParse({ status: "INACTIVE", admissionCancellation: true, remarks: "  " }).success, false);
  assert.equal(changeStudentStatusSchema.safeParse({ status: "INACTIVE", admissionCancellation: true, remarks: "x".repeat(501) }).success, false);
  assert.equal(changeStudentStatusSchema.safeParse({ status: "INACTIVE", admissionCancellation: true, remarks: "Admission withdrawn" }).success, true);
  assert.equal(changeStudentStatusSchema.safeParse({ status: "INACTIVE" }).success, true);
});

test("exam list passes selected academic year without relaxing existing teacher scope", () => {
  const page = readFileSync("src/app/[schoolSlug]/(app)/exams/page.tsx", "utf8");
  const list = readFileSync("src/features/exams/components/ExamList.tsx", "utf8");
  const service = readFileSync("src/features/exams/services/exam.service.ts", "utf8");
  assert.match(page, /AcademicYearSelect value=\{academicYearId\}/);
  assert.match(page, /academicYearId \? <ExamList/);
  assert.match(list, /URLSearchParams\(\{ academicYearId \}\)/);
  assert.match(service, /academicYearId \? \{ academicYearId \}/);
  assert.match(service, /assignedExamScheduleFilter\(item\)/);
});

test("cancelled admissions read-only register uses explicit events and a fee permission boundary", () => {
  const register = readFileSync("src/features/admissions/AdmissionsRegister.tsx", "utf8");
  const cancelled = readFileSync("src/features/admissions/CancelledAdmissionsRegister.tsx", "utf8");
  const service = readFileSync("src/features/students/services/student.service.ts", "utf8");
  assert.match(register, /if \(!cancellationAdmin\) notFound\(\)/);
  assert.match(register, /canViewFees=\{hasModuleAccess\(actor,"FEES","VIEW"\)/);
  assert.match(cancelled, /schoolId, sourceType: "ADMISSION_CANCELLATION"/);
  assert.match(cancelled, /if \(!canViewFees \|\| !event.enrollmentId\)/);
  assert.match(service, /Resolve pending online payments before cancelling/);
});
