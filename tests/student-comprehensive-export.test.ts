import assert from "node:assert/strict";
import test from "node:test";

import { createStudentComprehensiveWorkbook } from "../src/features/students/services/student-comprehensive-export.service.ts";

test("creates a premium multi-sheet student workbook", async () => {
  const sectionNames = [
    "Overview",
    "All Details",
    "Enrollment",
    "Attendance",
    "Fees",
    "Results",
    "Documents",
    "Activity",
    "Parents",
  ];
  const workbook = createStudentComprehensiveWorkbook({
    schoolName: "Sample School",
    studentName: "Sample Student",
    admissionNo: "STD-001",
    generatedAt: "2026-10-09T10:00:00.000Z",
    sections: sectionNames.map((title, index) => ({
      key: title.toLowerCase().replaceAll(" ", "-"),
      title,
      columns: ["Status", "Value"],
      rows: [{ Status: index % 2 ? "PENDING" : "ACTIVE", Value: index + 1 }],
    })),
  }, "Report Administrator");

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), sectionNames);
  for (const sheet of workbook.worksheets) {
    assert.equal(sheet.views[0]?.showGridLines, false);
    assert.equal(sheet.getCell("A1").value, "SAMPLE SCHOOL");
    assert.equal(sheet.getCell("A3").value, sheet.name.toUpperCase());
    assert.equal(sheet.getCell("A7").value, "Status");
    assert.equal(sheet.getCell("A1").fill.type, "pattern");
    assert.ok(sheet.properties.tabColor?.argb);
  }

  // Overview contains clickable internal hyperlinks to all other sheets
  const overview = workbook.getWorksheet("Overview");
  assert.ok(overview);
  const linkCell = overview.getCell("D12");
  assert.ok(
    typeof linkCell.value === "object" &&
      linkCell.value !== null &&
      "hyperlink" in linkCell.value &&
      String(linkCell.value.hyperlink).startsWith("#"),
  );

  const buffer = await workbook.xlsx.writeBuffer();
  assert.ok(buffer.byteLength > 5_000);
});

test("adds live formulas for fees, attendance, and results and neutralizes formula injection", async () => {
  const workbook = createStudentComprehensiveWorkbook(
    {
      schoolName: "ABC Public School",
      studentName: "Sai Rao",
      admissionNo: "DEMO26-0001",
      generatedAt: "2026-12-28T02:30:00.000Z",
      sections: [
        {
          key: "overview",
          title: "Overview",
          columns: ["Metric", "Value"],
          rows: [
            { Metric: "Fees payable", Value: 15000 },
            { Metric: "Fees paid", Value: 10000 },
            { Metric: "Fees outstanding", Value: 5000 },
          ],
        },
        {
          key: "attendance",
          title: "Attendance",
          columns: ["Date", "Status", "Remarks"],
          rows: [
            { Date: "2026-12-01", Status: "PRESENT", Remarks: "On time" },
            { Date: "2026-12-02", Status: "ABSENT", Remarks: "=SUM(1,2)" },
            { Date: "2026-12-03", Status: "LATE", Remarks: "Bus delayed" },
          ],
        },
        {
          key: "fees",
          title: "Fees",
          columns: [
            "Record Type",
            "Academic Year",
            "Plan / Receipt",
            "Term",
            "Category / Mode",
            "Details",
            "Due / Payment Date",
            "Payable",
            "Paid",
            "Outstanding",
            "Status",
            "Reference",
          ],
          rows: [
            {
              "Record Type": "Fee Term",
              "Academic Year": "2026-27",
              "Plan / Receipt": "Standard",
              Term: "Term 1",
              "Category / Mode": "Tuition",
              Details: "TERMLY",
              "Due / Payment Date": "2026-06-15",
              Payable: 10000,
              Paid: 10000,
              Outstanding: 0,
              Status: "PAID",
              Reference: null,
            },
            {
              "Record Type": "Fee Term",
              "Academic Year": "2026-27",
              "Plan / Receipt": "Standard",
              Term: "Term 2",
              "Category / Mode": "Tuition",
              Details: "TERMLY",
              "Due / Payment Date": "2026-10-15",
              Payable: 5000,
              Paid: 0,
              Outstanding: 5000,
              Status: "PENDING",
              Reference: null,
            },
            {
              "Record Type": "Payment",
              "Academic Year": "2026-27",
              "Plan / Receipt": "FEE-001",
              Term: null,
              "Category / Mode": "UPI",
              Details: "Fee payment",
              "Due / Payment Date": "2026-06-10",
              Payable: null,
              Paid: 10000,
              Outstanding: null,
              Status: "SUCCESS",
              Reference: "UTR123",
            },
          ],
        },
        {
          key: "results",
          title: "Results",
          columns: [
            "Subject",
            "Marks Obtained",
            "Maximum Marks",
            "Pass Marks",
            "Percentage",
            "Status",
          ],
          rows: [
            {
              Subject: "Mathematics",
              "Marks Obtained": 82,
              "Maximum Marks": 100,
              "Pass Marks": 35,
              Percentage: "82.0%",
              Status: "PASS",
            },
          ],
        },
      ],
    },
    "Super Admin",
  );

  // Formula-injection check on Attendance remarks
  const attendance = workbook.getWorksheet("Attendance");
  assert.ok(attendance);
  assert.equal(attendance.getCell("C9").value, "'=SUM(1,2)");
  assert.equal(attendance.getCell("A8").value instanceof Date, true);
  assert.deepEqual(attendance.getCell("F14").value, { formula: "IF(A14>0,(B14+C14)/A14,0)" });

  // Fees live SUMIF & term-wise SUMIFS formulas
  const fees = workbook.getWorksheet("Fees");
  assert.ok(fees);
  assert.deepEqual(fees.getCell("H12").value, { formula: 'SUMIF(A8:A10,"Fee Term",H8:H10)' });
  assert.deepEqual(fees.getCell("I13").value, { formula: 'SUMIF(A8:A10,"Payment",I8:I10)' });
  assert.equal(fees.getCell("A17").value, "Term 1");
  assert.deepEqual(fees.getCell("B17").value, { formula: 'SUMIFS(H8:H10,A8:A10,"Fee Term",D8:D10,A17)' });

  // Results live SUM formula
  const results = workbook.getWorksheet("Results");
  assert.ok(results);
  assert.deepEqual(results.getCell("A12").value, { formula: "SUM(B8:B8)" });

  // Overview currency formatting
  const overview = workbook.getWorksheet("Overview");
  assert.ok(overview);
  assert.equal(overview.getCell("B8").numFmt, "₹#,##0.00");
});
