import assert from "node:assert/strict";
import test from "node:test";
import { defaultStudioColumns, matchesRequestedClass, nextStudioRun, organizeStudioRows, parseReportRequest, safeStudioCsvCell, scheduledStudioConfig, schoolDate, studioConfigSchema, studioTotals, type StudioConfig } from "../src/features/reports/studio-core.ts";
import { canUseStudio } from "../src/features/reports/studio-policy.ts";

function config(patch: Partial<StudioConfig> = {}): StudioConfig {
  return { kind: "attendance", academicYearId: "year-a", syllabusId: "", branchId: "", classId: "", sectionId: "", from: "2026-12-01", to: "2026-12-23", columns: defaultStudioColumns("attendance"), groupBy: "", sortBy: "", threshold: 75, term: "", descending: false, ...patch };
}

const admin = { role: "SCHOOL_ADMIN", customPermissionsEnabled: false, permissions: [], school: { routeAccessRestricted: false, allowedRoutes: [] } };
test("all report sources correspond to accessible administrator workspaces", () => {
  for (const kind of ["attendance", "fees", "academics", "admissions", "management"] as const) assert.equal(canUseStudio(admin, kind), true, kind);
});
test("restricted schools cannot expose disabled source modules through the report studio", () => {
  const restricted = { ...admin, school: { routeAccessRestricted: true, allowedRoutes: ["reports", "attendance/reports/low"] } };
  assert.equal(canUseStudio(restricted, "attendance"), true);
  assert.equal(canUseStudio(restricted, "fees"), false);
  assert.equal(canUseStudio(restricted, "management"), false);
  assert.equal(canUseStudio({ ...admin, school: { routeAccessRestricted: true, allowedRoutes: ["attendance/reports/low"] } }, "attendance"), false);
});
test("delegated staff, parents and teachers cannot bypass administrator report access", () => {
  for (const role of ["TEACHER", "PARENT", "STUDENT", "ACCOUNTANT"]) assert.equal(canUseStudio({ ...admin, role, customPermissionsEnabled: true, permissions: ["REPORTS:MANAGE", "ATTENDANCE:MANAGE", "STUDENTS:MANAGE"] }, "attendance"), false, role);
});

test("report scope rejects invalid dates, reversed ranges and orphan sections", () => {
  for (const patch of [{ from: "2026-02-30" }, { from: "2026-12-24" }, { sectionId: "foreign-section" }, { threshold: 101 }, { threshold: -1 }]) assert.equal(studioConfigSchema.safeParse(config(patch)).success, false);
  assert.equal(studioConfigSchema.safeParse(config()).success, true);
});
test("columns are allowlisted and cannot request protected fields or duplicated values", () => {
  for (const columns of [["phone"], ["student", "student"], [], ["student", "sql"]]) assert.equal(studioConfigSchema.safeParse(config({ columns })).success, false);
  assert.equal(studioConfigSchema.safeParse({ ...config(), schoolId: "another-school" }).success, false);
});
test("grouping, sorting and admission section scope are validated for their report", () => {
  assert.equal(studioConfigSchema.safeParse(config({ groupBy: "student" })).success, false);
  assert.equal(studioConfigSchema.safeParse(config({ sortBy: "phone" })).success, false);
  assert.equal(studioConfigSchema.safeParse(config({ kind: "admissions", columns: defaultStudioColumns("admissions"), classId: "c", sectionId: "s" })).success, false);
});
test("totals add counts and money but never percentages or mixed units", () => {
  const rows = [{ attended: 3, sessions: 4, percentage: 75 }, { attended: 1, sessions: 2, percentage: 50 }];
  assert.deepEqual(studioTotals(rows, config()), { attended: 4, sessions: 6 });
  assert.deepEqual(studioTotals([{ value: 90 }, { value: 10000 }], config({ kind: "management", columns: ["value"] })), {});
  assert.deepEqual(studioTotals([{ paid: 0.1 }, { paid: 0.2 }], config({ kind: "fees", columns: ["paid"] })), { paid: 0.3 });
});
test("grouping uses natural order and sorts numerically within each group", () => {
  const rows = [{ class: "10", percentage: 70 }, { class: "2", percentage: 15 }, { class: "2", percentage: 60 }];
  assert.deepEqual(organizeStudioRows(rows, config({ groupBy: "class", sortBy: "percentage", descending: true })).map(row => [row.class, row.percentage]), [["2", 60], ["2", 15], ["10", 70]]);
  assert.equal(rows[0].class, "10", "original source rows are not mutated");
  for (const descending of [true, false]) assert.equal(organizeStudioRows([{ percentage: null }, { percentage: 50 }], config({ sortBy: "percentage", descending }))[1].percentage, null);
});
test("CSV neutralizes spreadsheet formula injection and quotes delimiters", () => {
  for (const value of ["=SUM(A1:A2)", "+cmd", "-cmd", "@SUM(A1)", "  =1", "\t=1", "\uFEFF=1"]) assert.ok(safeStudioCsvCell(value).startsWith('"\''));
  assert.equal(safeStudioCsvCell('A, "B"\nC'), '"A, ""B""\nC"');
  assert.equal(safeStudioCsvCell(-20), '"-20"');
  assert.equal(safeStudioCsvCell(null), '""');
});
test("plain language class matching handles Arabic, Roman numerals and ordinals without false matches", () => {
  assert.equal(matchesRequestedClass("VIII", "8"), true);
  assert.equal(matchesRequestedClass("Class VIII", "8"), true);
  assert.equal(matchesRequestedClass("8", "viii"), true);
  assert.equal(matchesRequestedClass("Grade 8", "VIII"), true);
  assert.equal(matchesRequestedClass("XII", "12th"), true);
  assert.equal(matchesRequestedClass("PRE KG", "pre-kg"), true);
  assert.equal(matchesRequestedClass("8A", "8"), false);
  assert.equal(matchesRequestedClass("10", "1"), false);
  assert.equal(matchesRequestedClass("VIII", "7"), false);
  assert.equal(matchesRequestedClass("Nursery", "LKG"), false);
});
test("plain language prepares an attendance request with class, section, threshold and period", () => {
  assert.deepEqual(parseReportRequest("Show Class 8 section A students with attendance below 75% this month"), { kind: "attendance", className: "8", sectionName: "a", threshold: 75, period: "MONTH", from: undefined, to: undefined });
});
test("plain language supports all five report topics and explicit date pairs", () => {
  for (const [question, kind] of [["Outstanding fees this academic year", "fees"], ["Subject performance last month", "academics"], ["Admissions this month", "admissions"], ["Management summary this month", "management"]]) assert.equal(parseReportRequest(question)?.kind, kind);
  const request = parseReportRequest("Attendance from 2026-12-01 to 2026-12-23");
  assert.equal(request?.from, "2026-12-01"); assert.equal(request?.to, "2026-12-23");
});
test("unsupported filters, sensitive requests and ambiguous questions are not silently executed", () => {
  for (const question of ["Attendance and fees", "Send attendance to parents", "Show attendance phone numbers", "Attendance girls", "Attendance for Ramesh", "Attendance last 7 days", "Compare exam performance", "Fee collection this month", "Attendance 2026-12-01", "Attendance section A", "Attendance below 120%", "Show failed students", "Attendance this week", "Attendance term 1"]) assert.equal(parseReportRequest(question), null, question);
});
test("IST day and schedule cadence work across UTC midnight and year boundaries", () => {
  assert.equal(schoolDate(new Date("2026-12-23T18:30:00Z")), "2026-12-24");
  assert.equal(nextStudioRun("NONE"), null);
  assert.equal(nextStudioRun("MONTHLY", new Date("2026-12-31T20:00:00Z"))?.toISOString(), "2027-02-01T02:30:00.000Z");
  assert.equal(nextStudioRun("WEEKLY", new Date("2026-12-31T20:00:00Z"))?.toISOString(), "2027-01-08T02:30:00.000Z");
});
test("scheduled date windows retain scope and end on the previous IST day", () => {
  const next = scheduledStudioConfig(config({ classId: "class-a", sectionId: "section-a" }), new Date("2027-01-01T02:30:00Z"));
  assert.equal(next.to, "2026-12-31"); assert.equal(next.from, "2026-12-09");
  assert.equal(next.academicYearId, "year-a"); assert.equal(next.classId, "class-a");
});
