import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { PassThrough, Readable } from "node:stream";
import { finished } from "node:stream/promises";

const values = ["Student", "Admission number", 1234.5, "తెలుగు", "000123", 0];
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
// SchoolDB uses the document workbook API, not WorkbookReader. ExcelJS 4.4
// has a known streaming-read ordering race (exceljs/exceljs#3064).
// Validate the streaming writer's actual XLSX output independently of that
// unused reader; preserve the strict reader reproduction as an opt-in diagnostic.
const streamedWorkbook = new ExcelJS.Workbook();
await streamedWorkbook.xlsx.load(buffer);
assert.deepEqual(streamedWorkbook.getWorksheet("SchoolDB").getRow(1).values.slice(1), values);
console.log("ExcelJS normal workbook and streaming writer output round-trips passed");

// Exercise the archive library's file and directory APIs as well as XLSX,
// since a major glob override must not silently break file discovery.
const { createRequire } = await import("node:module");
const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const require = createRequire(import.meta.url);
const archiver = require("archiver");
const unzipper = require("unzipper");
const dir = await mkdtemp(join(tmpdir(), "schooldb-archive-test-"));
try {
  await writeFile(join(dir, "sample.txt"), "SchoolDB fixture");
  const archive = archiver("zip");
  const stream = new PassThrough();
  const parts = [];
  stream.on("data", chunk => parts.push(chunk));
  archive.on("error", error => stream.destroy(error));
  archive.pipe(stream);
  archive.glob("*.txt", { cwd: dir }, { prefix: "glob" });
  archive.directory(dir, "directory");
  const completion = finished(stream);
  await archive.finalize();
  await completion;
  const zip = await unzipper.Open.buffer(Buffer.concat(parts));
  for (const name of ["glob/sample.txt", "directory/sample.txt"]) {
    const entry = zip.files.find(file => file.path === name);
    assert.ok(entry, name);
    assert.equal((await entry.buffer()).toString(), "SchoolDB fixture");
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log("Archive file and directory discovery passed");

// Keep the upstream bug visible; do not accept unresolved shared-string cells.
// Run this explicitly before introducing streaming imports into SchoolDB.
if (process.argv.includes("--check-stream-reader")) {
  const rows = [];
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), { worksheets: "emit", sharedStrings: "cache" });
  for await (const worksheet of reader) for await (const row of worksheet) rows.push(row.values.slice(1));
  assert.deepEqual(rows, [values]);
  console.log("Experimental streaming reader round-trip passed");
} else {
  console.log("Streaming reader is not used by SchoolDB; upstream diagnostic: --check-stream-reader");
}
