import { isRosterRow, sortRoster } from "../roster-order";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { recordAuditLog } from "@/lib/audit";

export type ExcelReportColumn<T> = {
  header: string;
  key: string;
  width?: number;
  value: (row: T, index: number) => string | number | Date | null | undefined;
  numFmt?: string;
};

export async function createSchoolReportWorkbook<T>({
  schoolName,
  reportName,
  periodLabel,
  columns,
  rows,
  sheetName = "Report",
  generatedBy = "SchoolDB authorized user",
  auditActor,
  preserveOrder = false,
}: {
  schoolName: string;
  reportName: string;
  periodLabel: string;
  columns: ExcelReportColumn<T>[];
  rows: T[];
  sheetName?: string;
  generatedBy?: string;
  auditActor?: Parameters<typeof recordAuditLog>[0]["actor"];
  preserveOrder?: boolean;
}) {
  // Roster exports share the on-screen order; financial/event journals keep chronology.
  if (!preserveOrder && rows.some(isRosterRow) && !/payment|ledger|audit|transaction|receipt|rank|merit|topper/i.test(reportName)) {
    rows = sortRoster(rows);
  }
  const reportId = randomUUID();
  const generatedAt = new Date();
  const actorName = auditActor
    ? [auditActor.user.firstName, auditActor.user.lastName].filter(Boolean).join(" ").trim() ||
      auditActor.designation ||
      auditActor.user.email ||
      generatedBy
    : generatedBy;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = actorName;
  workbook.lastModifiedBy = actorName;
  workbook.created = generatedAt;
  workbook.subject = `${reportName} · ${periodLabel}`;
  workbook.keywords = `SchoolDB, report, ${reportId}`;
  const sheet = workbook.addWorksheet(sheetName.substring(0, 31), {
    views: [{ state: "frozen", ySplit: 5 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  sheet.headerFooter.oddFooter = `&L${actorName} · ${generatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}&CReport ID ${reportId}&RPage &P of &N`;
  const lastColumn = Math.max(columns.length, 1);

  for (let row = 1; row <= 3; row += 1) sheet.mergeCells(row, 1, row, lastColumn);
  sheet.getCell("A1").value = schoolName.toUpperCase();
  sheet.getCell("A2").value = reportName.toUpperCase();
  sheet.getCell("A3").value = periodLabel;

  [1, 2, 3].forEach((row) => {
    sheet.getRow(row).alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(row).font = { bold: true, size: row === 1 ? 16 : row === 2 ? 13 : 11 };
  });
  sheet.getRow(1).height = 25;
  sheet.getRow(2).height = 22;
  sheet.getRow(3).height = 20;
  sheet.getRow(4).height = 8;

  columns.forEach((column, index) => {
    const cell = sheet.getCell(5, index + 1);
    cell.value = column.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF091540" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD1D5DB" } },
      left: { style: "thin", color: { argb: "FFD1D5DB" } },
      bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
      right: { style: "thin", color: { argb: "FFD1D5DB" } },
    };
    sheet.getColumn(index + 1).width = column.width ?? 18;
  });
  sheet.getRow(5).height = 28;

  rows.forEach((item, rowIndex) => {
    const excelRow = sheet.getRow(rowIndex + 6);
    columns.forEach((column, columnIndex) => {
      const cell = excelRow.getCell(columnIndex + 1);
      cell.value = column.value(item, rowIndex) ?? "";
      if (column.numFmt) cell.numFmt = column.numFmt;
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = {
        top: { style: "hair", color: { argb: "FFE5E7EB" } },
        left: { style: "hair", color: { argb: "FFE5E7EB" } },
        bottom: { style: "hair", color: { argb: "FFE5E7EB" } },
        right: { style: "hair", color: { argb: "FFE5E7EB" } },
      };
    });
  });

  sheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: Math.max(rows.length + 5, 5), column: lastColumn } };
  if (auditActor) {
    await recordAuditLog({
      actor: auditActor,
      module: "SYSTEM",
      action: "EXPORT",
      entityType: "REPORT_DOWNLOAD",
      entityId: reportId,
      summary: `Exported ${reportName}.`,
      metadata: { reportName, periodLabel, reportId, rowCount: rows.length },
    });
  }
  return workbook;
}

export function reportDateRange(from?: string, to?: string) {
  if (from && to) return `Date Range: ${from} to ${to}`;
  if (from) return `From Date: ${from}`;
  if (to) return `Up to Date: ${to}`;
  return "Date Range: All records";
}

export function safeReportFilename(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
