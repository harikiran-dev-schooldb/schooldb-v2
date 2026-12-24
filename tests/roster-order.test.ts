import assert from "node:assert/strict";
import test from "node:test";
import { sortRoster, compareAcademicClasses } from "../src/lib/roster-order.ts";

test("rosters finish each class and section before starting the next", () => {
  const rows = [
    { className: "LKG", sectionName: "B", rollNo: 1 },
    { className: "LKG", sectionName: "A", rollNo: 10 },
    { className: "Pre Kg", sectionName: "A", rollNo: 2 },
    { className: "LKG", sectionName: "A", rollNo: 2 },
    { className: "Pre Kg", sectionName: "A", rollNo: 1 },
    { className: "LKG", sectionName: "A", rollNo: 1 },
  ];
  assert.deepEqual(sortRoster(rows).map(r => `${r.className} ${r.sectionName} ${r.rollNo}`), ["Pre Kg A 1", "Pre Kg A 2", "LKG A 1", "LKG A 2", "LKG A 10", "LKG B 1"]);
  assert.equal(rows[0].sectionName, "B", "source results are not mutated");
});
test("school class positions take precedence; tied positions use academic order", () => {
  const rows = [
    { class: { name: "LKG", displayOrder: 2 }, section: { name: "A" }, rollNo: 1 },
    { class: { name: "UKG", displayOrder: 1 }, section: { name: "A" }, rollNo: 1 },
  ];
  assert.equal(sortRoster(rows)[0].class.name, "UKG");
  assert.ok(compareAcademicClasses("Class II", "Class X") < 0);
  assert.ok(compareAcademicClasses("Grade 2", "Grade 10") < 0);
  assert.ok(compareAcademicClasses("UKG", "Class I") < 0);
});
test("missing rolls sort last in their section, then by natural admission number", () => {
  const rows = [{ className: "LKG", sectionName: "A", rollNo: null, admissionNo: "ADM-10" }, { className: "LKG", sectionName: "A", rollNo: null, admissionNo: "ADM-2" }, { className: "LKG", sectionName: "A", rollNo: 1, admissionNo: "ADM-99" }];
  assert.deepEqual(sortRoster(rows).map(r => r.admissionNo), ["ADM-99", "ADM-2", "ADM-10"]);
});
test("nested directory, enrollment and fee shapes use the same order", () => {
  const a = { rollNo: 2, class: { name: "Pre KG" }, section: { name: "A" }, student: { admissionNo: "ADM-2" } };
  const b = { rollNo: 1, class: { name: "LKG" }, section: { name: "A" }, student: { admissionNo: "ADM-1" } };
  assert.equal(sortRoster([{ enrollments: [b] }, { enrollments: [a] }])[0].enrollments[0], a);
  assert.equal(sortRoster([{ studentEnrollment: b }, { studentEnrollment: a }])[0].studentEnrollment, a);
});
test("pagination applied after sorting preserves class groups across boundaries", () => {
  const rows = Array.from({ length: 20 }, (_, index) => ({ className: index % 2 ? "LKG" : "Pre KG", sectionName: "A", rollNo: Math.floor(index / 2) + 1 }));
  const ordered = sortRoster(rows.reverse());
  assert.ok(ordered.slice(0, 10).every(row => row.className === "Pre KG"));
  assert.equal(ordered.slice(10)[0].rollNo, 1);
});
