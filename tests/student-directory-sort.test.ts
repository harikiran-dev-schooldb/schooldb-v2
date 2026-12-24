import assert from "node:assert/strict";
import test from "node:test";
import { sortStudentDirectory } from "../src/lib/student-directory-sort.ts";

const student = (id: string, fullName: string | null, admissionNo: string, rollNo: number | null, name = "LKG") => ({ id, fullName, admissionNo, enrollments: [{ rollNo, class: { name }, section: { name: "A" } }] });

test("header name sorting applies to the full directory before taking a page", () => {
  const rows = [student("c", "Zoya", "ADM-3", 1), student("a", "Anita", "ADM-1", 3), student("b", "Bina", "ADM-2", 2)];
  assert.deepEqual(sortStudentDirectory(rows, "fullName", "asc").slice(0, 2).map(s => s.id), ["a", "b"]);
  assert.deepEqual(sortStudentDirectory(rows, "fullName", "desc").map(s => s.id), ["c", "b", "a"]);
  assert.deepEqual(sortStudentDirectory(rows).map(s => s.id), ["c", "b", "a"]);
});
test("roll and admission numbers use numeric ordering, with missing values last", () => {
  const rows = [student("ten", null, "ADM-10", 10), student("two", "", "ADM-2", 2), student("missing", "Zoya", "ADM-20", null)];
  assert.deepEqual(sortStudentDirectory(rows, "rollNo").map(s => s.id), ["two", "ten", "missing"]);
  assert.deepEqual(sortStudentDirectory(rows, "rollNo", "desc").map(s => s.id), ["ten", "two", "missing"]);
  assert.deepEqual(sortStudentDirectory(rows, "admissionNo").map(s => s.id), ["two", "ten", "missing"]);
  assert.equal(sortStudentDirectory(rows, "fullName", "desc")[0].id, "missing");
});
test("class column uses academic class order", () => {
  const rows = [student("x", "A", "10", 1, "X"), student("kg", "B", "2", 1, "Pre KG"), student("ii", "C", "3", 1, "II")];
  assert.deepEqual(sortStudentDirectory(rows, "className").map(s => s.id), ["kg", "ii", "x"]);
});
