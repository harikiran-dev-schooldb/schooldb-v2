import ExcelJS from "exceljs";

import type { StudentComprehensiveReport } from "./student-comprehensive-report.service";

const NAVY = "FF0B1220";
const COBALT = "FF1E3BB5";
const ROYAL = "FF2345C8";
const SOFT_COBALT = "FFEEF2FF";
const SOFT_BLUE_BORDER = "FFC9D3E2";
const BORDER_COLOR = "FFDCE2EA";
const ZEBRA = "FFF8FAFC";
const SLATE = "FF475569";
const MUTED = "FF64748B";
const INR_FMT = "₹#,##0.00";
const NUM_FMT = "#,##0.00";
const INT_FMT = "#,##0";
const DATE_FMT = "dd-mmm-yyyy";
const PCT_FMT = "0.0%";

const SECTION_PALETTES = [
  { accent: "FF1E3BB5", light: "FFEEF2FF", tab: "FF2345C8" }, // Overview
  { accent: "FF334155", light: "FFF1F5F9", tab: "FF475569" }, // All Details
  { accent: "FF0369A1", light: "FFF0F9FF", tab: "FF0284C7" }, // Enrollment
  { accent: "FF0F766E", light: "FFF0FDFA", tab: "FF0D9488" }, // Attendance
  { accent: "FFB45309", light: "FFFFFBEB", tab: "FFD97706" }, // Fees
  { accent: "FF4338CA", light: "FFEEF2FF", tab: "FF4F46E5" }, // Results
  { accent: "FF0E7490", light: "FFECFEFF", tab: "FF06B6D4" }, // Documents
  { accent: "FF475569", light: "FFF8FAFC", tab: "FF64748B" }, // Activity
  { accent: "FF6D28D9", light: "FFF5F3FF", tab: "FF7C3AED" }, // Parents
] as const;

const DETAIL_GROUP_COLORS: Record<string, { fill: string; text: string }> = {
  Identity: { fill: "FFDCE6FF", text: "FF172B7A" },
  Government: { fill: "FFEDE9FE", text: "FF5B21B6" },
  Demographic: { fill: "FFE0F2FE", text: "FF075985" },
  Contact: { fill: "FFCCFBF1", text: "FF0F766E" },
  Address: { fill: "FFFEF3C7", text: "FF92400E" },
  Health: { fill: "FFFFE4E6", text: "FF9F1239" },
  Parents: { fill: "FFE0E7FF", text: "FF3730A3" },
  Services: { fill: "FFDCFCE7", text: "FF166534" },
  Other: { fill: "FFF1F5F9", text: "FF334155" },
  Audit: { fill: "FFE2E8F0", text: "FF475569" },
};

const POSITIVE_STATUSES = new Set([
  "ACTIVE",
  "PRESENT",
  "PAID",
  "PASS",
  "PASSED",
  "SUCCESS",
  "APPROVED",
  "PUBLISHED",
  "LOCKED",
  "YES",
]);
const NEGATIVE_STATUSES = new Set([
  "ABSENT",
  "OVERDUE",
  "FAIL",
  "FAILED",
  "VOID",
  "VOIDED",
  "REJECTED",
  "CANCELLED",
  "INACTIVE",
  "TC_ISSUED",
]);
const WARNING_STATUSES = new Set([
  "LATE",
  "PENDING",
  "PARTIAL",
  "ON_LEAVE",
  "EXCUSED",
  "HALF_DAY",
  "DRAFT",
]);
const INFO_STATUSES = new Set(["WAIVED", "ALUMNI", "REFUNDED"]);

const CURRENCY_COLUMNS = new Set([
  "Payable",
  "Paid",
  "Outstanding",
  "Fees payable",
  "Fees paid",
  "Fees outstanding",
]);
const DECIMAL_COLUMNS = new Set([
  "Marks Obtained",
  "Maximum Marks",
  "Pass Marks",
  "Size (KB)",
]);
const INTEGER_COLUMNS = new Set(["Roll No", "Attendance records"]);
const CENTER_COLUMNS = new Set([
  "Status",
  "Exam Status",
  "Active",
  "Locked",
  "Visible to Family",
  "Date",
  "Admission Date",
  "Due / Payment Date",
  "Exam Date",
  "Record Type",
  "Grade",
  "Percentage",
]);
const STATUS_COLUMNS = new Set(["Status", "Exam Status", "Active"]);
const SECTION_DESCRIPTIONS: Record<string, string> = {
  overview: "Key metrics snapshot and portfolio navigation",
  details: "Personal, government, contact, health, and parent fields",
  enrollment: "Academic year placement, class, section, roll no, and house",
  attendance: "Daily/period attendance log with live rate summary",
  fees: "Fee terms, payment receipts, and term-wise balance summary",
  results: "Subject-wise exam marks, percentages, and grades",
  documents: "Uploaded student documents and family visibility",
  activity: "Recorded profile, academic, and status events",
  parents: "Parent and guardian contact records",
};

function sanitizeSheetName(raw: string, used: Set<string>): string {
  const cleaned =
    raw
      .replace(/[:\\/?*[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 31) || "Sheet";
  if (!used.has(cleaned)) {
    used.add(cleaned);
    return cleaned;
  }
  for (let i = 2; i < 100; i += 1) {
    const suffix = ` (${i})`;
    const candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return cleaned;
}

function escapeSheetRef(name: string): string {
  return `'${name.replaceAll("'", "''")}'`;
}

function sanitizeText(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function parseIsoDateOnly(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatIsoDateTimeIst(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

function colLetter(index1Based: number): string {
  let num = index1Based;
  let result = "";
  while (num > 0) {
    const mod = (num - 1) % 26;
    result = String.fromCharCode(65 + mod) + result;
    num = Math.floor((num - 1) / 26);
  }
  return result;
}

function thinBorder(color = BORDER_COLOR): Partial<ExcelJS.Borders> {
  return {
    top: { style: "thin", color: { argb: color } },
    left: { style: "thin", color: { argb: color } },
    bottom: { style: "thin", color: { argb: color } },
    right: { style: "thin", color: { argb: color } },
  };
}

function hairBorder(color = BORDER_COLOR): Partial<ExcelJS.Borders> {
  return {
    top: { style: "hair", color: { argb: color } },
    left: { style: "hair", color: { argb: color } },
    bottom: { style: "hair", color: { argb: color } },
    right: { style: "hair", color: { argb: color } },
  };
}

function computeColumnWidth(header: string, values: unknown[]): number {
  const longestHeaderWord = header
    .split(/\s+/)
    .reduce((max, word) => Math.max(max, word.length), header.length * 0.85);
  let longest = Math.max(longestHeaderWord, 10);
  for (const raw of values) {
    if (raw === null || raw === undefined || raw === "") continue;
    const text =
      typeof raw === "number"
        ? `₹${raw.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
        : String(raw);
    for (const line of text.split(/\r?\n/)) {
      longest = Math.max(longest, line.length);
    }
  }
  return Math.min(Math.max(Math.ceil(longest + 4), 12), 48);
}

function estimateRowHeight(
  values: Array<{ text: string; width: number }>,
  base = 20,
): number {
  let maxLines = 1;
  for (const item of values) {
    if (!item.text) continue;
    const charsPerLine = Math.max(8, Math.floor(item.width * 1.05));
    let lines = 0;
    for (const part of item.text.split(/\r?\n/)) {
      lines += Math.max(1, Math.ceil(part.length / charsPerLine));
    }
    maxLines = Math.max(maxLines, lines);
  }
  return Math.min(Math.max(base, maxLines * 14.5 + 8), 110);
}

function applyStatusStyle(cell: ExcelJS.Cell, value: string) {
  const normalized = value.toUpperCase().replace(/\s+/g, "_");
  if (POSITIVE_STATUSES.has(normalized)) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFDCFCE7" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF166534" } };
  } else if (NEGATIVE_STATUSES.has(normalized)) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEE2E2" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF991B1B" } };
  } else if (WARNING_STATUSES.has(normalized)) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEF3C7" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF92400E" } };
  } else if (INFO_STATUSES.has(normalized)) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E7FF" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF3730A3" } };
  }
}

export function createStudentComprehensiveWorkbook(
  report: StudentComprehensiveReport,
  generatedBy: string,
) {
  const workbook = new ExcelJS.Workbook();
  const generatedAt = new Date(report.generatedAt);
  const generatedIst = generatedAt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });

  workbook.creator = generatedBy;
  workbook.lastModifiedBy = generatedBy;
  workbook.created = generatedAt;
  workbook.modified = generatedAt;
  workbook.company = report.schoolName;
  workbook.title = `${report.studentName} (${report.admissionNo}) — Student 360 Report`;
  workbook.subject = `Complete Student 360 portfolio for ${report.studentName}`;
  workbook.keywords = `SchoolDB, Student 360, portfolio, ${report.admissionNo}`;
  workbook.description = `Generated by SchoolDB on ${generatedIst} IST for ${report.schoolName}.`;

  const usedSheetNames = new Set<string>();
  const sheetEntries = report.sections.map((section, index) => ({
    section,
    index,
    sheetName: sanitizeSheetName(section.title, usedSheetNames),
  }));

  for (const { section, index: sectionIndex, sheetName } of sheetEntries) {
    const palette = SECTION_PALETTES[sectionIndex % SECTION_PALETTES.length];
    const worksheet = workbook.addWorksheet(sheetName, {
      properties: { tabColor: { argb: palette.tab }, defaultRowHeight: 20 },
      views: [{ state: "frozen", ySplit: 7, showGridLines: false }],
      pageSetup: {
        orientation: section.columns.length > 4 ? "landscape" : "portrait",
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: "1:7",
        margins: {
          left: 0.3,
          right: 0.3,
          top: 0.45,
          bottom: 0.5,
          header: 0.2,
          footer: 0.2,
        },
      },
    });

    const isOverview = section.key === "overview";
    const lastColumn = Math.max(
      section.columns.length,
      isOverview ? 4 : 1,
    );

    // Header Banner (Rows 1–5) — preserves A1 (school uppercase) & A3 (section title uppercase)
    for (let row = 1; row <= 5; row += 1) {
      if (lastColumn > 1) worksheet.mergeCells(row, 1, row, lastColumn);
    }

    worksheet.getCell("A1").value = report.schoolName.toUpperCase();
    worksheet.getCell("A2").value =
      `${report.studentName.toUpperCase()}  ·  STUDENT 360 PORTFOLIO`;
    worksheet.getCell("A3").value = section.title.toUpperCase();
    worksheet.getCell("A4").value =
      `Admission No: ${report.admissionNo}  |  Records: ${section.rows.length}  |  Prepared by: ${generatedBy}  |  Generated: ${generatedIst} IST`;
    worksheet.getCell("A5").value =
      "CONFIDENTIAL STUDENT RECORD  ·  FOR AUTHORIZED SCHOOL USE ONLY  ·  SCHOOLDB";

    const bannerStyles = [
      { row: 1, fill: NAVY, size: 16, bold: true, color: "FFFFFFFF", height: 32 },
      { row: 2, fill: NAVY, size: 11, bold: true, color: "FFBFDBFE", height: 22 },
      { row: 3, fill: palette.accent, size: 12, bold: true, color: "FFFFFFFF", height: 26 },
      { row: 4, fill: palette.light, size: 9.5, bold: true, color: NAVY, height: 22 },
      { row: 5, fill: "FFF1F5F9", size: 8, bold: true, color: MUTED, height: 18 },
    ] as const;

    for (const style of bannerStyles) {
      for (let col = 1; col <= lastColumn; col += 1) {
        const cell = worksheet.getCell(style.row, col);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: style.fill },
        };
      }
      const r = worksheet.getRow(style.row);
      r.font = {
        name: "Calibri",
        bold: style.bold,
        size: style.size,
        color: { argb: style.color },
      };
      r.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      r.height = style.height;
    }

    worksheet.getRow(6).height = 10;

    // Column widths
    const colWidths = section.columns.map((colName) => {
      const values = section.rows.map((row) => row[colName]);
      let width = computeColumnWidth(colName, values);
      if (isOverview && colName === "Metric") width = Math.max(width, 28);
      if (isOverview && colName === "Value") width = Math.max(width, 34);
      if (colName === "Details" || colName === "Description" || colName === "Remarks" || colName === "Notes") {
        width = Math.max(width, 26);
      }
      return width;
    });

    // Ensure extra overview directory columns have generous widths
    if (isOverview) {
      const overviewExtraWidths = [24, 34, 14, 18];
      for (let col = 1; col <= 4; col += 1) {
        colWidths[col - 1] = Math.max(
          colWidths[col - 1] ?? 0,
          overviewExtraWidths[col - 1],
        );
      }
    }

    // Table header row (Row 7 — starts at A7)
    section.columns.forEach((column, columnIndex) => {
      const cell = worksheet.getCell(7, columnIndex + 1);
      cell.value = column;
      cell.font = {
        name: "Calibri",
        bold: true,
        size: 10,
        color: { argb: "FFFFFFFF" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: NAVY },
      };
      const isRight =
        CURRENCY_COLUMNS.has(column) ||
        DECIMAL_COLUMNS.has(column) ||
        INTEGER_COLUMNS.has(column);
      const isCenter = CENTER_COLUMNS.has(column);
      cell.alignment = {
        horizontal: isRight ? "right" : isCenter ? "center" : "left",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = thinBorder(SOFT_BLUE_BORDER);
      worksheet.getColumn(columnIndex + 1).width = colWidths[columnIndex];
    });
    if (isOverview && section.columns.length < 4) {
      for (let col = section.columns.length + 1; col <= 4; col += 1) {
        worksheet.getColumn(col).width = colWidths[col - 1];
      }
    }
    worksheet.getRow(7).height = 28;

    // Data rows (Row 8+)
    section.rows.forEach((row, rowIndex) => {
      const excelRowNumber = rowIndex + 8;
      const excelRow = worksheet.getRow(excelRowNumber);
      const rowTexts: Array<{ text: string; width: number }> = [];
      const metricName = isOverview ? String(row.Metric ?? "") : "";
      const isCurrencyMetric =
        isOverview &&
        (metricName === "Fees payable" ||
          metricName === "Fees paid" ||
          metricName === "Fees outstanding");

      section.columns.forEach((column, columnIndex) => {
        const cell = excelRow.getCell(columnIndex + 1);
        const raw = row[column];

        const isoDate = parseIsoDateOnly(raw);
        const isoDateTime =
          column === "Date and Time" || column === "Uploaded" || column === "Updated"
            ? formatIsoDateTimeIst(raw)
            : null;

        if (isoDate) {
          cell.value = isoDate;
          cell.numFmt = DATE_FMT;
        } else if (isoDateTime) {
          cell.value = isoDateTime;
        } else if (typeof raw === "number") {
          cell.value = raw;
        } else if (typeof raw === "boolean") {
          cell.value = raw ? "Yes" : "No";
        } else if (typeof raw === "string") {
          cell.value = sanitizeText(raw);
        } else {
          cell.value = "";
        }

        const displayForHeight = isoDate
          ? "01-Jan-2026"
          : isoDateTime ?? (raw === null || raw === undefined ? "" : String(raw));
        rowTexts.push({
          text: displayForHeight,
          width: colWidths[columnIndex] ?? 18,
        });

        cell.font = {
          name: "Calibri",
          size: 10,
          bold: isOverview && column === "Metric",
          color: { argb: NAVY },
        };

        const isCurrencyCol = CURRENCY_COLUMNS.has(column) || (isCurrencyMetric && column === "Value");
        const isDecimalCol = DECIMAL_COLUMNS.has(column);
        const isIntegerCol = INTEGER_COLUMNS.has(column);
        const isCenter = CENTER_COLUMNS.has(column) || Boolean(isoDate);

        if (isCurrencyCol && typeof cell.value === "number") {
          cell.numFmt = INR_FMT;
          cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
          if (column === "Paid" || metricName === "Fees paid") {
            cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF047857" } };
          } else if (
            (column === "Outstanding" || metricName === "Fees outstanding") &&
            cell.value > 0.005
          ) {
            cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB45309" } };
          }
        } else if (isDecimalCol && typeof cell.value === "number") {
          cell.numFmt = NUM_FMT;
          cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
        } else if (isIntegerCol && typeof cell.value === "number") {
          cell.numFmt = INT_FMT;
          cell.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
        } else if (isCenter) {
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        } else {
          cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
        }

        cell.border = hairBorder(BORDER_COLOR);

        if (rowIndex % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: ZEBRA },
          };
        }

        // Category pill on All Details
        if (section.key === "details" && column === "Section" && typeof raw === "string") {
          const groupStyle = DETAIL_GROUP_COLORS[raw] ?? { fill: SOFT_COBALT, text: COBALT };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: groupStyle.fill },
          };
          cell.font = {
            name: "Calibri",
            size: 9.5,
            bold: true,
            color: { argb: groupStyle.text },
          };
          cell.alignment = { horizontal: "center", vertical: "middle" };
        }

        // Record Type pill on Fees
        if (section.key === "fees" && column === "Record Type" && typeof raw === "string") {
          const isPayment = raw.toUpperCase() === "PAYMENT";
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: isPayment ? "FFD1FAE5" : "FFDCE6FF" },
          };
          cell.font = {
            name: "Calibri",
            size: 9.5,
            bold: true,
            color: { argb: isPayment ? "FF065F46" : "FF172B7A" },
          };
        }

        // Status badge
        if (STATUS_COLUMNS.has(column) && typeof raw === "string" && raw.trim()) {
          applyStatusStyle(cell, raw.trim());
        }

        // Subtle highlight for positive percentage in Results
        if (section.key === "results" && column === "Percentage" && typeof raw === "string") {
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COBALT } };
        }
      });

      excelRow.height = estimateRowHeight(rowTexts, 21);
    });

    if (!section.rows.length) {
      if (section.columns.length > 1) {
        worksheet.mergeCells(8, 1, 8, section.columns.length);
      }
      const emptyCell = worksheet.getCell(8, 1);
      emptyCell.value = `No ${section.title.toLowerCase()} records available.`;
      emptyCell.alignment = { horizontal: "center", vertical: "middle" };
      emptyCell.font = {
        name: "Calibri",
        italic: true,
        size: 10,
        color: { argb: MUTED },
      };
      emptyCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: palette.light },
      };
      emptyCell.border = thinBorder(BORDER_COLOR);
      worksheet.getRow(8).height = 30;
    }

    // Bottom outline & autofilter covering the primary table
    const dataStartRow = 8;
    const dataEndRow = section.rows.length > 0 ? 7 + section.rows.length : 8;
    worksheet.autoFilter = {
      from: { row: 7, column: 1 },
      to: { row: Math.max(7 + section.rows.length, 7), column: Math.max(section.columns.length, 1) },
    };

    // Add live-formula summary blocks per section
    if (isOverview) {
      appendOverviewDirectory(
        worksheet,
        dataEndRow + 2,
        sheetEntries.filter((entry) => entry.section.key !== "overview"),
        report,
        generatedBy,
        generatedIst,
      );
    } else if (section.key === "fees" && section.rows.length > 0) {
      appendFeesSummary(worksheet, section, dataStartRow, dataEndRow);
    } else if (section.key === "attendance" && section.rows.length > 0) {
      appendAttendanceSummary(worksheet, section, dataStartRow, dataEndRow);
    } else if (section.key === "results" && section.rows.length > 0) {
      appendResultsSummary(worksheet, section, dataStartRow, dataEndRow);
    }

    // Running print header & footer
    worksheet.headerFooter.oddFooter = `&LConfidential · ${report.admissionNo}&C${report.studentName} · ${section.title}&RPage &P of &N`;
  }

  return workbook;
}

function appendOverviewDirectory(
  worksheet: ExcelJS.Worksheet,
  startRow: number,
  otherSheets: Array<{
    section: StudentComprehensiveReport["sections"][number];
    index: number;
    sheetName: string;
  }>,
  report: StudentComprehensiveReport,
  generatedBy: string,
  generatedIst: string,
) {
  if (otherSheets.length === 0) return;

  worksheet.mergeCells(startRow, 1, startRow, 4);
  const titleCell = worksheet.getCell(startRow, 1);
  titleCell.value = "PORTFOLIO DIRECTORY  ·  CLICK ANY SHEET TO JUMP";
  titleCell.font = { name: "Calibri", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COBALT } };
  titleCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(startRow).height = 24;

  const headerRow = startRow + 1;
  const headers = ["Sheet", "Contents", "Records", "Navigation"];
  headers.forEach((label, idx) => {
    const cell = worksheet.getCell(headerRow, idx + 1);
    cell.value = label;
    cell.font = { name: "Calibri", bold: true, size: 9.5, color: { argb: NAVY } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SOFT_COBALT } };
    cell.alignment = {
      horizontal: idx === 2 || idx === 3 ? "center" : "left",
      vertical: "middle",
    };
    cell.border = thinBorder(SOFT_BLUE_BORDER);
  });
  worksheet.getRow(headerRow).height = 22;

  otherSheets.forEach((entry, idx) => {
    const r = headerRow + 1 + idx;
    const fill = idx % 2 === 1 ? ZEBRA : "FFFFFFFF";
    const c1 = worksheet.getCell(r, 1);
    c1.value = entry.sheetName;
    c1.font = { name: "Calibri", bold: true, size: 10, color: { argb: NAVY } };
    c1.alignment = { horizontal: "left", vertical: "middle" };

    const c2 = worksheet.getCell(r, 2);
    c2.value = SECTION_DESCRIPTIONS[entry.section.key] ?? entry.section.title;
    c2.font = { name: "Calibri", size: 9.5, color: { argb: SLATE } };
    c2.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    const c3 = worksheet.getCell(r, 3);
    c3.value = entry.section.rows.length;
    c3.numFmt = INT_FMT;
    c3.font = { name: "Calibri", bold: true, size: 10, color: { argb: NAVY } };
    c3.alignment = { horizontal: "center", vertical: "middle" };

    const c4 = worksheet.getCell(r, 4);
    c4.value = {
      text: `Open ${entry.sheetName} →`,
      hyperlink: `#${escapeSheetRef(entry.sheetName)}!A1`,
    };
    c4.font = {
      name: "Calibri",
      bold: true,
      size: 9.5,
      color: { argb: ROYAL },
      underline: true,
    };
    c4.alignment = { horizontal: "center", vertical: "middle" };

    for (let col = 1; col <= 4; col += 1) {
      const cell = worksheet.getCell(r, col);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
      cell.border = thinBorder(BORDER_COLOR);
    }
    worksheet.getRow(r).height = 22;
  });

  const noteRow = headerRow + 2 + otherSheets.length;
  worksheet.mergeCells(noteRow, 1, noteRow, 4);
  const noteCell = worksheet.getCell(noteRow, 1);
  noteCell.value = `Prepared for ${report.schoolName}  ·  Student: ${report.studentName} (${report.admissionNo})  ·  Exported by: ${generatedBy} on ${generatedIst} IST`;
  noteCell.font = { name: "Calibri", italic: true, size: 9, color: { argb: MUTED } };
  noteCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  noteCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  noteCell.border = thinBorder(BORDER_COLOR);
  worksheet.getRow(noteRow).height = 24;
}

function appendFeesSummary(
  worksheet: ExcelJS.Worksheet,
  section: StudentComprehensiveReport["sections"][number],
  dataStartRow: number,
  dataEndRow: number,
) {
  const typeColIdx = section.columns.indexOf("Record Type") + 1;
  const termColIdx = section.columns.indexOf("Term") + 1;
  const payableColIdx = section.columns.indexOf("Payable") + 1;
  const paidColIdx = section.columns.indexOf("Paid") + 1;
  const outstandingColIdx = section.columns.indexOf("Outstanding") + 1;
  if (typeColIdx <= 0 || payableColIdx <= 0 || paidColIdx <= 0 || outstandingColIdx <= 0) {
    return;
  }

  const typeCol = colLetter(typeColIdx);
  const payableCol = colLetter(payableColIdx);
  const paidCol = colLetter(paidColIdx);
  const outstandingCol = colLetter(outstandingColIdx);
  const typeRange = `${typeCol}${dataStartRow}:${typeCol}${dataEndRow}`;
  const payableRange = `${payableCol}${dataStartRow}:${payableCol}${dataEndRow}`;
  const paidRange = `${paidCol}${dataStartRow}:${paidCol}${dataEndRow}`;
  const outstandingRange = `${outstandingCol}${dataStartRow}:${outstandingCol}${dataEndRow}`;

  const totalRow = dataEndRow + 2;
  const feeTermTotalRow = totalRow;
  const labelEndCol = Math.max(1, payableColIdx - 1);
  if (labelEndCol > 1) worksheet.mergeCells(feeTermTotalRow, 1, feeTermTotalRow, labelEndCol);
  const totalLabel = worksheet.getCell(feeTermTotalRow, 1);
  totalLabel.value = "TOTAL ASSIGNED FEE TERMS";
  totalLabel.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  totalLabel.alignment = { horizontal: "right", vertical: "middle" };

  const feeTermPayable = worksheet.getCell(feeTermTotalRow, payableColIdx);
  feeTermPayable.value = { formula: `SUMIF(${typeRange},"Fee Term",${payableRange})` };
  const feeTermPaid = worksheet.getCell(feeTermTotalRow, paidColIdx);
  feeTermPaid.value = { formula: `SUMIF(${typeRange},"Fee Term",${paidRange})` };
  const feeTermOutstanding = worksheet.getCell(feeTermTotalRow, outstandingColIdx);
  feeTermOutstanding.value = { formula: `SUMIF(${typeRange},"Fee Term",${outstandingRange})` };

  for (let col = 1; col <= section.columns.length; col += 1) {
    const cell = worksheet.getCell(feeTermTotalRow, col);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.border = thinBorder(SOFT_BLUE_BORDER);
    if ([payableColIdx, paidColIdx, outstandingColIdx].includes(col)) {
      cell.numFmt = INR_FMT;
      cell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      cell.alignment = { horizontal: "right", vertical: "middle" };
    }
  }
  worksheet.getRow(feeTermTotalRow).height = 24;

  // Separate row for Payment Receipts (never double-counted with Fee Terms)
  const receiptRow = feeTermTotalRow + 1;
  if (labelEndCol > 1) worksheet.mergeCells(receiptRow, 1, receiptRow, labelEndCol);
  const receiptLabel = worksheet.getCell(receiptRow, 1);
  receiptLabel.value = "TOTAL PAYMENT RECEIPTS RECORDED";
  receiptLabel.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FF065F46" } };
  receiptLabel.alignment = { horizontal: "right", vertical: "middle" };

  const receiptPaid = worksheet.getCell(receiptRow, paidColIdx);
  receiptPaid.value = { formula: `SUMIF(${typeRange},"Payment",${paidRange})` };
  for (let col = 1; col <= section.columns.length; col += 1) {
    const cell = worksheet.getCell(receiptRow, col);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
    cell.border = thinBorder("FFA7F3D0");
  }
  receiptPaid.numFmt = INR_FMT;
  receiptPaid.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FF065F46" } };
  receiptPaid.alignment = { horizontal: "right", vertical: "middle" };
  worksheet.getRow(receiptRow).height = 22;

  // Term-wise rollup table if Term column exists
  if (termColIdx <= 0) return;
  const termNames = [
    ...new Set(
      section.rows
        .filter((row) => String(row["Record Type"] ?? "") === "Fee Term")
        .map((row) => String(row.Term ?? "").trim())
        .filter(Boolean),
    ),
  ];
  if (termNames.length === 0) return;

  const termCol = colLetter(termColIdx);
  const termRange = `${termCol}${dataStartRow}:${termCol}${dataEndRow}`;
  const blockStart = receiptRow + 2;

  worksheet.mergeCells(blockStart, 1, blockStart, 5);
  const heading = worksheet.getCell(blockStart, 1);
  heading.value = "TERM-WISE FEE SUMMARY";
  heading.font = { name: "Calibri", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  heading.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COBALT } };
  heading.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(blockStart).height = 24;

  const subHeaderRow = blockStart + 1;
  ["Term", "Total Payable", "Total Paid", "Outstanding", "% Collected"].forEach((label, idx) => {
    const c = worksheet.getCell(subHeaderRow, idx + 1);
    c.value = label;
    c.font = { name: "Calibri", bold: true, size: 9.5, color: { argb: NAVY } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SOFT_COBALT } };
    c.alignment = { horizontal: idx === 0 ? "left" : "right", vertical: "middle" };
    c.border = thinBorder(SOFT_BLUE_BORDER);
  });
  worksheet.getRow(subHeaderRow).height = 21;

  termNames.forEach((termName, idx) => {
    const r = subHeaderRow + 1 + idx;
    const bg = idx % 2 === 1 ? ZEBRA : "FFFFFFFF";
    const termCell = worksheet.getCell(r, 1);
    termCell.value = sanitizeText(termName);
    termCell.font = { name: "Calibri", bold: true, size: 10, color: { argb: NAVY } };
    termCell.alignment = { horizontal: "left", vertical: "middle" };

    const pCell = worksheet.getCell(r, 2);
    pCell.value = { formula: `SUMIFS(${payableRange},${typeRange},"Fee Term",${termRange},A${r})` };
    pCell.numFmt = INR_FMT;
    pCell.alignment = { horizontal: "right", vertical: "middle" };

    const paidCell = worksheet.getCell(r, 3);
    paidCell.value = { formula: `SUMIFS(${paidRange},${typeRange},"Fee Term",${termRange},A${r})` };
    paidCell.numFmt = INR_FMT;
    paidCell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FF047857" } };
    paidCell.alignment = { horizontal: "right", vertical: "middle" };

    const outCell = worksheet.getCell(r, 4);
    outCell.value = { formula: `SUMIFS(${outstandingRange},${typeRange},"Fee Term",${termRange},A${r})` };
    outCell.numFmt = INR_FMT;
    outCell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFB45309" } };
    outCell.alignment = { horizontal: "right", vertical: "middle" };

    const pctCell = worksheet.getCell(r, 5);
    pctCell.value = { formula: `IF(B${r}>0,C${r}/B${r},0)` };
    pctCell.numFmt = PCT_FMT;
    pctCell.font = { name: "Calibri", bold: true, size: 10, color: { argb: COBALT } };
    pctCell.alignment = { horizontal: "right", vertical: "middle" };

    for (let col = 1; col <= 5; col += 1) {
      const cell = worksheet.getCell(r, col);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      cell.border = thinBorder(BORDER_COLOR);
    }
    worksheet.getRow(r).height = 21;
  });
}

function appendAttendanceSummary(
  worksheet: ExcelJS.Worksheet,
  section: StudentComprehensiveReport["sections"][number],
  dataStartRow: number,
  dataEndRow: number,
) {
  const statusColIdx = section.columns.indexOf("Status") + 1;
  if (statusColIdx <= 0) return;

  const statusCol = colLetter(statusColIdx);
  const range = `${statusCol}${dataStartRow}:${statusCol}${dataEndRow}`;
  const startRow = dataEndRow + 2;

  worksheet.mergeCells(startRow, 1, startRow, 6);
  const title = worksheet.getCell(startRow, 1);
  title.value = "ATTENDANCE SUMMARY  (LIVE FORMULAS)";
  title.font = { name: "Calibri", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  title.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(startRow).height = 24;

  const items: Array<{
    label: string;
    formula: string;
    numFmt: string;
    color: string;
  }> = [
    { label: "Total Records", formula: `COUNTA(${range})`, numFmt: INT_FMT, color: NAVY },
    { label: "Present", formula: `COUNTIF(${range},"PRESENT")`, numFmt: INT_FMT, color: "FF166534" },
    { label: "Late", formula: `COUNTIF(${range},"LATE")`, numFmt: INT_FMT, color: "FF92400E" },
    { label: "Absent", formula: `COUNTIF(${range},"ABSENT")`, numFmt: INT_FMT, color: "FF991B1B" },
    {
      label: "Excused / Leave",
      formula: `COUNTIF(${range},"EXCUSED")+COUNTIF(${range},"ON_LEAVE")`,
      numFmt: INT_FMT,
      color: COBALT,
    },
    {
      label: "Attendance Rate",
      formula: `IF(A${startRow + 2}>0,(B${startRow + 2}+C${startRow + 2})/A${startRow + 2},0)`,
      numFmt: PCT_FMT,
      color: "FF0F766E",
    },
  ];

  items.forEach((item, idx) => {
    const labelCell = worksheet.getCell(startRow + 1, idx + 1);
    labelCell.value = item.label;
    labelCell.font = { name: "Calibri", bold: true, size: 9, color: { argb: MUTED } };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
    labelCell.alignment = { horizontal: "center", vertical: "middle" };
    labelCell.border = thinBorder("FF99F6E4");

    const valCell = worksheet.getCell(startRow + 2, idx + 1);
    valCell.value = { formula: item.formula };
    valCell.numFmt = item.numFmt;
    valCell.font = { name: "Calibri", bold: true, size: 12, color: { argb: item.color } };
    valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
    valCell.alignment = { horizontal: "center", vertical: "middle" };
    valCell.border = thinBorder("FF99F6E4");
  });
  worksheet.getRow(startRow + 1).height = 20;
  worksheet.getRow(startRow + 2).height = 26;
}

function appendResultsSummary(
  worksheet: ExcelJS.Worksheet,
  section: StudentComprehensiveReport["sections"][number],
  dataStartRow: number,
  dataEndRow: number,
) {
  const obtainedIdx = section.columns.indexOf("Marks Obtained") + 1;
  const maxIdx = section.columns.indexOf("Maximum Marks") + 1;
  const statusIdx = section.columns.indexOf("Status") + 1;
  if (obtainedIdx <= 0 || maxIdx <= 0) return;

  const obtCol = colLetter(obtainedIdx);
  const maxCol = colLetter(maxIdx);
  const obtRange = `${obtCol}${dataStartRow}:${obtCol}${dataEndRow}`;
  const maxRange = `${maxCol}${dataStartRow}:${maxCol}${dataEndRow}`;
  const startRow = dataEndRow + 2;

  worksheet.mergeCells(startRow, 1, startRow, 5);
  const title = worksheet.getCell(startRow, 1);
  title.value = "ACADEMIC PERFORMANCE SUMMARY  (LIVE FORMULAS)";
  title.font = { name: "Calibri", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  title.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(startRow).height = 24;

  const statusRange =
    statusIdx > 0
      ? `${colLetter(statusIdx)}${dataStartRow}:${colLetter(statusIdx)}${dataEndRow}`
      : null;

  const items: Array<{ label: string; formula: string; numFmt: string; color: string }> = [
    { label: "Total Marks Obtained", formula: `SUM(${obtRange})`, numFmt: NUM_FMT, color: NAVY },
    { label: "Total Maximum Marks", formula: `SUMIF(${obtRange},">=0",${maxRange})`, numFmt: NUM_FMT, color: NAVY },
    {
      label: "Overall Percentage",
      formula: `IF(B${startRow + 2}>0,A${startRow + 2}/B${startRow + 2},0)`,
      numFmt: PCT_FMT,
      color: "FF4338CA",
    },
    {
      label: "Passed",
      formula: statusRange
        ? `COUNTIF(${statusRange},"PASS")+COUNTIF(${statusRange},"PASSED")`
        : `0`,
      numFmt: INT_FMT,
      color: "FF166534",
    },
    {
      label: "Failed / Absent",
      formula: statusRange
        ? `COUNTIF(${statusRange},"FAIL")+COUNTIF(${statusRange},"FAILED")+COUNTIF(${statusRange},"ABSENT")`
        : `0`,
      numFmt: INT_FMT,
      color: "FF991B1B",
    },
  ];

  items.forEach((item, idx) => {
    const labelCell = worksheet.getCell(startRow + 1, idx + 1);
    labelCell.value = item.label;
    labelCell.font = { name: "Calibri", bold: true, size: 9, color: { argb: MUTED } };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SOFT_COBALT } };
    labelCell.alignment = { horizontal: "center", vertical: "middle" };
    labelCell.border = thinBorder(SOFT_BLUE_BORDER);

    const valCell = worksheet.getCell(startRow + 2, idx + 1);
    valCell.value = { formula: item.formula };
    valCell.numFmt = item.numFmt;
    valCell.font = { name: "Calibri", bold: true, size: 12, color: { argb: item.color } };
    valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
    valCell.alignment = { horizontal: "center", vertical: "middle" };
    valCell.border = thinBorder(SOFT_BLUE_BORDER);
  });
  worksheet.getRow(startRow + 1).height = 20;
  worksheet.getRow(startRow + 2).height = 26;
}
