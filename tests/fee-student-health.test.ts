import assert from "node:assert/strict";
import test from "node:test";

import {
  buildStudentFeeHealthBucket,
  classifyStudentFeeStatus,
} from "../src/features/fees/services/fee-student-health.core.ts";

test("classifyStudentFeeStatus classifies paid, partial, pending, and waived accurately", () => {
  assert.equal(
    classifyStudentFeeStatus({ totalPayable: 5000, totalPaid: 5000, allWaived: false, hasNonWaived: true }),
    "PAID",
  );
  assert.equal(
    classifyStudentFeeStatus({ totalPayable: 5000, totalPaid: 2000, allWaived: false, hasNonWaived: true }),
    "PARTIAL",
  );
  assert.equal(
    classifyStudentFeeStatus({ totalPayable: 5000, totalPaid: 0, allWaived: false, hasNonWaived: true }),
    "PENDING",
  );
  assert.equal(
    classifyStudentFeeStatus({ totalPayable: 0, totalPaid: 0, allWaived: true, hasNonWaived: false }),
    "WAIVED",
  );
  assert.equal(
    classifyStudentFeeStatus({ totalPayable: 0, totalPaid: 0, allWaived: false, hasNonWaived: false }),
    "WAIVED",
  );
});

test("buildStudentFeeHealthBucket counts each student once and reconciles sums", () => {
  const bucket = buildStudentFeeHealthBucket("Term 1", "Term 1", [
    { totalPayable: 10000, totalPaid: 10000, allWaived: false, hasNonWaived: true },
    { totalPayable: 10000, totalPaid: 4000, allWaived: false, hasNonWaived: true },
    { totalPayable: 10000, totalPaid: 0, allWaived: false, hasNonWaived: true },
    { totalPayable: 0, totalPaid: 0, allWaived: true, hasNonWaived: false },
  ]);

  assert.equal(bucket.totalStudents, 4);
  assert.equal(bucket.paidCount, 1);
  assert.equal(bucket.partialCount, 1);
  assert.equal(bucket.pendingCount, 1);
  assert.equal(bucket.waivedCount, 1);
  assert.equal(
    bucket.paidCount + bucket.partialCount + bucket.pendingCount + bucket.waivedCount,
    bucket.totalStudents,
  );
  assert.equal(bucket.totalPayable, 30000);
  assert.equal(bucket.totalPaid, 14000);
  assert.equal(bucket.outstanding, 16000);
  assert.equal(bucket.collectionEfficiency, 46.7);
});
