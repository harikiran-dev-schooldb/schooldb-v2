import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { canReviewStudentConcern, canSubmitStudentConcern } from "../src/features/students/confidential-care-policy.ts";
import { matchesStudentTermStatus, studentTermBalances } from "../src/features/reports/student-term-balances.ts";

test("confidential care reviewer is the school's designated privacy authority, never delegated staff or designation-only", () => {
  assert.equal(
    canReviewStudentConcern({ role: "SCHOOL_ADMIN", designation: "Principal", isPrivacyAuthority: true }),
    true,
  );
  assert.equal(
    canReviewStudentConcern({ role: "SCHOOL_ADMIN", designation: "Director", isPrivacyAuthority: true }),
    true,
  );
  assert.equal(
    canReviewStudentConcern({ role: "SCHOOL_ADMIN", designation: "Principal", isPrivacyAuthority: false }),
    false,
  );
  assert.equal(canReviewStudentConcern({ role: "SUPER_ADMIN", isPrivacyAuthority: true }), false);
  for (const actor of [{ role: "SCHOOL_ADMIN", designation: "Vice Principal" }, { role: "SCHOOL_ADMIN" }, { role: "TEACHER", designation: "Principal", isPrivacyAuthority: true }, { role: "ACCOUNTANT" }, { role: "RECEPTIONIST" }, { role: "PARENT" }, { role: "STUDENT" }]) assert.equal(canReviewStudentConcern(actor), false);
  assert.equal(canSubmitStudentConcern({ role: "TEACHER" }), true);
  assert.equal(canSubmitStudentConcern({ role: "RECEPTIONIST" }), true);
  assert.equal(canSubmitStudentConcern({ role: "STUDENT" }), false);
  assert.equal(canSubmitStudentConcern({ role: "PARENT" }), false);
});
test("student term status uses all categories and separates immutable student IDs", () => {
  const base = { studentId: "a", admissionNo: "1050", student: "A", className: "6", sectionName: "A", term: "First term" };
  const rows = studentTermBalances([
    { ...base, payable: 100.10, paid: 100.10, outstanding: 0 },
    { ...base, payable: 200.20, paid: 0, outstanding: 200.20 },
    { ...base, studentId: "b", student: "B", payable: 300, paid: 0, outstanding: 300 },
    { ...base, term: "Second term", payable: 50, paid: 50, outstanding: 0 },
    { ...base, studentId: "c", payable: 0, paid: 0, outstanding: 0 },
  ]);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].payable, 300.30);
  assert.equal(rows[0].status, "PARTIAL");
  assert.equal(rows[1].status, "PENDING");
  assert.equal(rows[2].status, "PAID");
  assert.equal(rows[3].status, "WAIVED");
  assert.equal(rows.filter(row => matchesStudentTermStatus(row, "OUTSTANDING")).length, 2);
  assert.equal(rows.filter(row => matchesStudentTermStatus(row, "PENDING")).length, 1);
});
test("confidential API and cancellation settlement retain explicit server guards", () => {
  const care = readFileSync("src/app/api/v1/students/[id]/care/route.ts", "utf8");
  assert.match(care, /review && !canReviewStudentConcern\(actor\)/);
  assert.match(care, /requireTeacherStudent\(id\)/);
  assert.match(care, /action: "VIEW"/);
  assert.match(care, /return ApiResponse.success\(null, "Concern submitted privately."/);
  const settlement = readFileSync("src/app/api/v1/admissions/cancellations/[id]/settlement/route.ts", "utf8");
  assert.match(settlement, /total !== input.expectedOutstandingPaise/);
  assert.match(settlement, /payableAmount: row.paidAmount/);
  assert.doesNotMatch(settlement, /tx\.feePayment\.(delete|update|create)/);
  assert.doesNotMatch(settlement, /tx\.feePaymentAllocation\.(delete|update|create)/);
});
