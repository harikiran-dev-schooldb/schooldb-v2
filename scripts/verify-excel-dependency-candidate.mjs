import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { PassThrough, Readable } from "node:stream";
import { finished } from "node:stream/promises";

const values = ["Student", "Admission number", 1234.5, "తెలుగు"];
const workbook = new ExcelJS.Workbook();
workbook.addWorksheet("SchoolDB").addRow(values);
const data = await workbook.xlsx.writeBuffer();
const read = new ExcelJS.Workbook();
await read.xlsx.load(data);
assert.deepEqual(read.getWorksheet("SchoolDB").getRow(1).values.slice(1), values);

const output = new PassThrough();
const chunks = [];
output.on("data", chunk => chunks.push(chunk));
const done = finished(output);
const writer = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: output, useSharedStrings: true });
const sheet = writer.addWorksheet("SchoolDB");
sheet.addRow(values).commit();
sheet.commit();
await writer.commit();
await done;
const buffer = Buffer.concat(chunks);
const rows = [];
const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), { worksheets: "emit", sharedStrings: "cache" });
for await (const worksheet of reader) for await (const row of worksheet) rows.push(row.values.slice(1));
assert.deepEqual(rows, [values]);
console.log("ExcelJS normal and streaming workbook round-trip passed");
