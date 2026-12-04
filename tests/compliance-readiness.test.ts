import assert from "node:assert/strict";
import test from "node:test";

import { csvCell, studentReadiness } from "../src/features/compliance/readiness.ts";

const completeStudent = {
  fullName: "Ananya Rao",
  fatherName: "Ravi Rao",
  fatherPhone: "9876543210",
  address: "12 School Road",
  city: "Bengaluru",
  state: "Karnataka",
  pincode: "560001",
  joinedDate: new Date("2026-06-01"),
  nationality: "Indian",
  apaarId: "APAAR-123",
  penNo: "PEN-456",
};

test("complete student identity is fully ready", () => {
  const readiness = studentReadiness(completeStudent);

  assert.equal(readiness.score, 100);
  assert.equal(readiness.coreReady, true);
  assert.equal(readiness.apaarReady, true);
  assert.equal(readiness.penReady, true);
  assert.deepEqual(readiness.issues, []);
});

test("APAAR and PEN gaps do not block UDISE core readiness", () => {
  const readiness = studentReadiness({
    ...completeStudent,
    apaarId: null,
    penNo: null,
  });

  assert.equal(readiness.coreReady, true);
  assert.equal(readiness.apaarReady, false);
  assert.equal(readiness.penReady, false);
  assert.deepEqual(readiness.issues, ["APAAR_ID", "PEN_NO"]);
});

test("readiness detects missing parent contact and incomplete address", () => {
  const readiness = studentReadiness({
    ...completeStudent,
    fatherPhone: null,
    address: null,
  });

  assert.equal(readiness.coreReady, false);
  assert.equal(readiness.parentContactAvailable, false);
  assert.ok(readiness.issues.includes("PARENT_CONTACT"));
  assert.ok(readiness.issues.includes("ADDRESS"));
});

test("CSV export neutralizes spreadsheet formulas and escapes quotes", () => {
  assert.equal(csvCell("=IMPORTXML('https://example.test')"), '"\'=IMPORTXML(\'https://example.test\')"');
  assert.equal(csvCell('Student "A"'), '"Student ""A"""');
});
