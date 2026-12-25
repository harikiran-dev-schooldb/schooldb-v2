import { execFileSync } from "node:child_process";
import zlib from "node:zlib";
import ExcelJS from "exceljs";

import {
  createLmsQuizQuestionSchema,
  type CreateLmsQuizQuestionInput,
} from "../schemas/lms.schema.ts";

export type McqParseResult = {
  questions: CreateLmsQuizQuestionInput[];
  warnings: string[];
};

const MAX_IMPORT_QUESTIONS = 250;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 10)),
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
}

/**
 * Extracts plain text from a .docx buffer by locating `word/document.xml`
 * directly inside the ZIP archive (supports stored and deflate entries).
 */
export function extractTextFromDocx(buffer: Buffer): string {
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    // Local file header signature: 0x04034b50
    if (buffer.readUInt32LE(offset) !== 0x04034b50) {
      // Fall back to scanning for Central Directory if streaming data descriptor was used
      break;
    }
    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraFieldLength = buffer.readUInt16LE(offset + 28);
    const fileNameStart = offset + 30;
    const fileName = buffer
      .subarray(fileNameStart, fileNameStart + fileNameLength)
      .toString("utf8");
    const dataStart = fileNameStart + fileNameLength + extraFieldLength;

    if (fileName === "word/document.xml" && compressedSize > 0) {
      const slice = buffer.subarray(dataStart, dataStart + compressedSize);
      const xml =
        compressionMethod === 0
          ? slice.toString("utf8")
          : compressionMethod === 8
            ? zlib.inflateRawSync(slice).toString("utf8")
            : "";
      if (xml) return docxXmlToText(xml);
    }

    if (compressedSize === 0) break;
    offset = dataStart + compressedSize;
  }

  // Fallback: locate End of Central Directory (0x06054b50) and scan central directory entries
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65558); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      const cdOffset = buffer.readUInt32LE(i + 16);
      const cdSize = buffer.readUInt32LE(i + 12);
      let pos = cdOffset;
      const end = Math.min(buffer.length, cdOffset + cdSize);
      while (pos + 46 <= end && buffer.readUInt32LE(pos) === 0x02014b50) {
        const compressionMethod = buffer.readUInt16LE(pos + 10);
        const compressedSize = buffer.readUInt32LE(pos + 20);
        const fileNameLength = buffer.readUInt16LE(pos + 28);
        const extraLength = buffer.readUInt16LE(pos + 30);
        const commentLength = buffer.readUInt16LE(pos + 32);
        const localHeaderOffset = buffer.readUInt32LE(pos + 42);
        const fileName = buffer
          .subarray(pos + 46, pos + 46 + fileNameLength)
          .toString("utf8");

        if (fileName === "word/document.xml") {
          const lhNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
          const lhExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
          const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
          const slice = buffer.subarray(dataStart, dataStart + compressedSize);
          const xml =
            compressionMethod === 0
              ? slice.toString("utf8")
              : compressionMethod === 8
                ? zlib.inflateRawSync(slice).toString("utf8")
                : "";
          if (xml) return docxXmlToText(xml);
        }

        pos += 46 + fileNameLength + extraLength + commentLength;
      }
      break;
    }
  }

  throw new Error("Could not read word/document.xml from DOCX file.");
}

function docxXmlToText(xml: string): string {
  const withBreaks = xml
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<\/w:tr>/g, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeXmlEntities(withBreaks)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

function unescapePdfString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    if (next === "n") {
      out += "\n";
      i++;
    } else if (next === "r") {
      out += "\r";
      i++;
    } else if (next === "t") {
      out += "\t";
      i++;
    } else if (next === "b") {
      out += "\b";
      i++;
    } else if (next === "f") {
      out += "\f";
      i++;
    } else if (next === "(" || next === ")" || next === "\\") {
      out += next;
      i++;
    } else if (next === "\n" || next === "\r") {
      if (next === "\r" && raw[i + 2] === "\n") i += 2;
      else i++;
    } else if (/[0-7]/.test(next)) {
      let oct = next;
      let j = i + 2;
      while (j < raw.length && oct.length < 3 && /[0-7]/.test(raw[j])) {
        oct += raw[j];
        j++;
      }
      out += String.fromCharCode(Number.parseInt(oct, 8));
      i = j - 1;
    } else {
      out += next;
      i++;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (!clean) return "";
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 2) {
    bytes.push(Number.parseInt(padded.slice(i, i + 2), 16));
  }
  // UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let text = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      text += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return text;
  }
  return Buffer.from(bytes).toString("latin1");
}

function extractTextFromPdfContentStream(content: string): string {
  const lines: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) ?? [];
  for (const block of btBlocks) {
    let currentLine = "";
    // Match TJ arrays, Tj strings, hex strings, or newline operators (T*, Td, TD, ')
    const tokenRegex =
      /\[((?:[^\]\\]|\\.|(?:\((?:[^()\\]|\\.)*\)))*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*(?:Tj|')|<([0-9A-Fa-f\s]+)>\s*Tj|\b(T\*|Td|TD)\b/g;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(block)) !== null) {
      if (match[1] !== undefined) {
        const arr = match[1];
        const partRegex = /\(((?:[^()\\]|\\.)*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g;
        let part: RegExpExecArray | null;
        while ((part = partRegex.exec(arr)) !== null) {
          if (part[1] !== undefined) {
            currentLine += unescapePdfString(part[1]);
          } else if (part[2] !== undefined) {
            currentLine += decodePdfHexString(part[2]);
          } else if (part[3] !== undefined) {
            const kern = Number.parseFloat(part[3]);
            if (kern < -180 && !currentLine.endsWith(" ")) {
              currentLine += " ";
            }
          }
        }
      } else if (match[2] !== undefined) {
        currentLine += unescapePdfString(match[2]);
      } else if (match[3] !== undefined) {
        currentLine += decodePdfHexString(match[3]);
      } else if (match[4] !== undefined) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = "";
        }
      }
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }
  return lines.join("\n");
}

/**
 * Extracts text from a PDF buffer. Uses `pdftotext` when available on the host,
 * and falls back to a built-in FlateDecode + PDF text-operator extractor.
 */
export function extractTextFromPdf(buffer: Buffer): string {
  // 1. Try system pdftotext if available (handles CID/ToUnicode CMap fonts best)
  try {
    const output = execFileSync("pdftotext", ["-layout", "-", "-"], {
      input: buffer,
      maxBuffer: 15 * 1024 * 1024,
      stdio: ["pipe", "pipe", "ignore"],
    }).toString("utf8");
    if (output.trim().length > 10) {
      return output.replace(/\r\n?/g, "\n").trim();
    }
  } catch {
    // Fall back to pure-Node PDF stream extraction
  }

  // 2. Pure-Node PDF stream extractor
  const raw = buffer.toString("latin1");
  const chunks: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBody = match[1];
    const streamBuf = Buffer.from(streamBody, "latin1");
    let decoded = "";
    try {
      decoded = zlib.inflateSync(streamBuf).toString("latin1");
    } catch {
      try {
        decoded = zlib.inflateRawSync(streamBuf).toString("latin1");
      } catch {
        decoded = streamBody;
      }
    }
    if (decoded.includes("BT") && decoded.includes("ET")) {
      const text = extractTextFromPdfContentStream(decoded);
      if (text.trim()) chunks.push(text.trim());
    }
  }

  return chunks.join("\n\n").trim();
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && csvText[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

function resolveAnswerIndex(rawAnswer: string, options: string[]): number {
  const cleaned = rawAnswer.trim().replace(/^[\(\[]+|[\)\].:]+$/g, "").trim();
  if (!cleaned) return -1;

  // Single letter A-F
  if (/^[a-fA-F]$/.test(cleaned)) {
    const idx = cleaned.toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) return idx;
  }

  // "Option A" / "Option 2"
  const optMatch = cleaned.match(/^(?:option|choice)\s*([a-fA-F]|[1-6])$/i);
  if (optMatch) {
    const token = optMatch[1];
    if (/^[a-fA-F]$/.test(token)) {
      const idx = token.toUpperCase().charCodeAt(0) - 65;
      if (idx >= 0 && idx < options.length) return idx;
    } else {
      const idx = Number.parseInt(token, 10) - 1;
      if (idx >= 0 && idx < options.length) return idx;
    }
  }

  // 1-based number 1-6
  if (/^[1-6]$/.test(cleaned)) {
    const idx = Number.parseInt(cleaned, 10) - 1;
    if (idx >= 0 && idx < options.length) return idx;
  }

  // Exact or prefix text match against option text
  const lower = cleaned.toLowerCase();
  const exactIdx = options.findIndex((opt) => opt.trim().toLowerCase() === lower);
  if (exactIdx !== -1) return exactIdx;

  // Leading letter + text like "B) Real and inverted"
  const leadLetter = cleaned.match(/^([a-fA-F])\s*[\)\.\:\-]/);
  if (leadLetter) {
    const idx = leadLetter[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) return idx;
  }

  return -1;
}

function parseTabularMcqs(rows: string[][]): McqParseResult {
  const warnings: string[] = [];
  const questions: CreateLmsQuizQuestionInput[] = [];
  if (rows.length < 2) {
    return { questions, warnings: ["Spreadsheet/CSV has no data rows."] };
  }

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ""));
  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const promptIdx = findCol(["question", "prompt", "questiontext", "q", "statement"]);
  const answerIdx = findCol([
    "answer",
    "correct",
    "correctanswer",
    "correctoption",
    "ans",
    "key",
  ]);
  const marksIdx = findCol(["marks", "mark", "points", "score"]);
  const explanationIdx = findCol(["explanation", "solution", "reason", "hint"]);
  const typeIdx = findCol(["type", "questiontype"]);

  const optionIndices: number[] = [];
  for (const key of [
    ["optiona", "option1", "a", "choicea", "choice1"],
    ["optionb", "option2", "b", "choiceb", "choice2"],
    ["optionc", "option3", "c", "choicec", "choice3"],
    ["optiond", "option4", "d", "choiced", "choice4"],
    ["optione", "option5", "e", "choicee", "choice5"],
    ["optionf", "option6", "f", "choicef", "choice6"],
  ]) {
    const idx = findCol(key);
    if (idx !== -1) optionIndices.push(idx);
  }

  if (promptIdx === -1 || answerIdx === -1 || optionIndices.length < 2) {
    return {
      questions,
      warnings: [
        "Could not detect required columns. Include headers: Question, Option A, Option B, Option C, Option D, Answer (optional: Marks, Explanation).",
      ],
    };
  }

  for (let r = 1; r < rows.length && questions.length < MAX_IMPORT_QUESTIONS; r++) {
    const row = rows[r];
    const prompt = (row[promptIdx] ?? "").trim();
    if (!prompt) continue;

    const options = optionIndices
      .map((i) => (row[i] ?? "").trim())
      .filter((opt) => opt.length > 0);
    if (options.length < 2) {
      warnings.push(`Row ${r + 1}: skipped (needs at least 2 options).`);
      continue;
    }

    const rawAnswer = (row[answerIdx] ?? "").trim();
    const correctOptionIndex = resolveAnswerIndex(rawAnswer, options);
    if (correctOptionIndex === -1) {
      warnings.push(`Row ${r + 1}: skipped (could not match answer "${rawAnswer}").`);
      continue;
    }

    const rawMarks = marksIdx !== -1 ? Number.parseInt(row[marksIdx] ?? "1", 10) : 1;
    const marks = Number.isInteger(rawMarks) && rawMarks >= 1 && rawMarks <= 100 ? rawMarks : 1;
    const explanation =
      explanationIdx !== -1 ? (row[explanationIdx] ?? "").trim() || null : null;

    const isTrueFalse =
      (typeIdx !== -1 && (row[typeIdx] ?? "").toUpperCase().includes("TRUE")) ||
      (options.length === 2 &&
        options[0].toLowerCase() === "true" &&
        options[1].toLowerCase() === "false");

    const parsed = createLmsQuizQuestionSchema.safeParse({
      prompt,
      type: isTrueFalse ? "TRUE_FALSE" : "SINGLE_CHOICE",
      options,
      correctOptionIndex,
      marks,
      explanation,
    });
    if (parsed.success) {
      questions.push(parsed.data);
    } else {
      warnings.push(`Row ${r + 1}: skipped (${parsed.error.issues[0]?.message ?? "invalid"}).`);
    }
  }

  return { questions, warnings };
}

/**
 * Parses unstructured or semi-structured MCQ text extracted from PDF, DOCX, TXT, or MD.
 * Supports:
 *   Q1. / 1. / 1) / Question 1:
 *   A) / A. / (A) / a) options (separate lines or inline)
 *   Answer: B / Ans: B / Correct: B / or * before/after the correct option
 *   Optional Marks: 2 and Explanation: ...
 */
export function parseMcqText(rawText: string): McqParseResult {
  const warnings: string[] = [];
  const questions: CreateLmsQuizQuestionInput[] = [];

  const normalized = rawText
    .replace(/\u00a0/g, " ")
    .replace(/\r\n?/g, "\n")
    .trim();

  if (!normalized) {
    return { questions, warnings: ["No readable text was found in the uploaded file."] };
  }

  const lines = normalized.split("\n");
  type DraftBlock = {
    numberLabel: string;
    promptLines: string[];
    options: Array<{ letter: string; text: string; starred: boolean }>;
    answerRaw: string | null;
    marks: number;
    explanationLines: string[];
    inExplanation: boolean;
  };

  const blocks: DraftBlock[] = [];
  let current: DraftBlock | null = null;

  const questionStartRe = /^(?:(?:Q(?:uestion)?\.?\s*(\d+))|(\d+))\s*[\.\)\:\-]\s+(.+)$/i;
  const optionLineRe = /^(\*?)\s*(?:\(([A-Fa-f])\)|([A-Fa-f])[\.\)\:\-])\s+(.+)$/;
  const answerLineRe = /^(?:Correct\s+Answer|Correct\s+Option|Correct|Answer|Ans\.?|Key)\s*[\:\-\=]\s*(.+)$/i;
  const explanationLineRe = /^(?:Explanation|Solution|Hint|Reason)\s*[\:\-]\s*(.+)$/i;
  const marksLineRe = /^(?:Marks?|Points?|Score)\s*[\:\-]\s*(\d+)/i;

  function flushCurrent() {
    if (current) blocks.push(current);
    current = null;
  }

  function extractInlineOptions(line: string): Array<{ letter: string; text: string; starred: boolean }> | null {
    // Handles lines like: "A) Real  B) Virtual  C) Erect  D) Same size"
    const matches = [...line.matchAll(/(?:^|\s)(\*?)(?:\(([A-Fa-f])\)|([A-Fa-f])[\.\)])\s+/g)];
    if (matches.length < 2) return null;
    const out: Array<{ letter: string; text: string; starred: boolean }> = [];
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? line.length) : line.length;
      let text = line.slice(start, end).trim();
      let starred = m[1] === "*";
      if (text.endsWith("*")) {
        starred = true;
        text = text.slice(0, -1).trim();
      }
      const letter = (m[2] ?? m[3] ?? "").toUpperCase();
      if (text) out.push({ letter, text, starred });
    }
    return out.length >= 2 ? out : null;
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const qMatch = line.match(questionStartRe);
    if (qMatch) {
      // Avoid splitting if we're inside a numbered explanation unless it's clearly a new question
      const numLabel = qMatch[1] ?? qMatch[2] ?? String(blocks.length + 1);
      let promptText = qMatch[3].trim();
      let marks = 1;
      const inlineMarks = promptText.match(/[\[\(]\s*(\d+)\s*(?:marks?|pts?)\s*[\]\)]$/i);
      if (inlineMarks) {
        marks = Number.parseInt(inlineMarks[1], 10) || 1;
        promptText = promptText.slice(0, inlineMarks.index).trim();
      }
      flushCurrent();
      current = {
        numberLabel: numLabel,
        promptLines: [promptText],
        options: [],
        answerRaw: null,
        marks,
        explanationLines: [],
        inExplanation: false,
      };
      continue;
    }

    if (!current) continue;

    const ansMatch = line.match(answerLineRe);
    if (ansMatch) {
      current.answerRaw = ansMatch[1].trim();
      current.inExplanation = false;
      continue;
    }

    const expMatch = line.match(explanationLineRe);
    if (expMatch) {
      current.explanationLines.push(expMatch[1].trim());
      current.inExplanation = true;
      continue;
    }

    const marksMatch = line.match(marksLineRe);
    if (marksMatch) {
      const parsedMarks = Number.parseInt(marksMatch[1], 10);
      if (parsedMarks >= 1 && parsedMarks <= 100) current.marks = parsedMarks;
      continue;
    }

    // Check multiple inline options on one line
    const inlineOpts = extractInlineOptions(line);
    if (inlineOpts) {
      current.options.push(...inlineOpts);
      current.inExplanation = false;
      continue;
    }

    const optMatch = line.match(optionLineRe);
    if (optMatch) {
      let optText = optMatch[4].trim();
      let starred = optMatch[1] === "*";
      if (optText.endsWith("*")) {
        starred = true;
        optText = optText.slice(0, -1).trim();
      }
      current.options.push({
        letter: (optMatch[2] ?? optMatch[3] ?? "").toUpperCase(),
        text: optText,
        starred,
      });
      current.inExplanation = false;
      continue;
    }

    // Continuation line
    if (current.inExplanation) {
      current.explanationLines.push(line);
    } else if (current.options.length > 0 && !current.answerRaw) {
      const lastOpt = current.options[current.options.length - 1];
      lastOpt.text = `${lastOpt.text} ${line}`.trim();
    } else if (current.options.length === 0) {
      current.promptLines.push(line);
    }
  }
  flushCurrent();

  for (const block of blocks) {
    if (questions.length >= MAX_IMPORT_QUESTIONS) break;
    const prompt = block.promptLines.join(" ").replace(/\s+/g, " ").trim();
    if (prompt.length < 2) continue;

    let optionTexts = block.options.map((o) => o.text).filter(Boolean).slice(0, 6);
    let type: "SINGLE_CHOICE" | "TRUE_FALSE" = "SINGLE_CHOICE";

    // Handle True/False questions with no explicit A/B lines
    if (
      optionTexts.length === 0 &&
      block.answerRaw &&
      /^(true|false)$/i.test(block.answerRaw.trim())
    ) {
      optionTexts = ["True", "False"];
      type = "TRUE_FALSE";
    } else if (
      optionTexts.length === 2 &&
      optionTexts[0].toLowerCase() === "true" &&
      optionTexts[1].toLowerCase() === "false"
    ) {
      type = "TRUE_FALSE";
    }

    if (optionTexts.length < 2) {
      warnings.push(`Q${block.numberLabel}: skipped (fewer than 2 options detected).`);
      continue;
    }

    let correctOptionIndex = block.options.findIndex((o) => o.starred);
    if (correctOptionIndex === -1 && block.answerRaw) {
      correctOptionIndex = resolveAnswerIndex(block.answerRaw, optionTexts);
    }

    if (correctOptionIndex === -1 || correctOptionIndex >= optionTexts.length) {
      warnings.push(
        `Q${block.numberLabel}: skipped (missing or unrecognized Answer; use "Answer: B" or prefix the correct option with *).`,
      );
      continue;
    }

    const explanation = block.explanationLines.join(" ").trim() || null;
    const validated = createLmsQuizQuestionSchema.safeParse({
      prompt,
      type,
      options: optionTexts,
      correctOptionIndex,
      marks: block.marks,
      explanation,
    });
    if (validated.success) {
      questions.push(validated.data);
    } else {
      warnings.push(
        `Q${block.numberLabel}: skipped (${validated.error.issues[0]?.message ?? "invalid question"}).`,
      );
    }
  }

  return { questions, warnings };
}

export async function parseMcqFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
): Promise<McqParseResult> {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();

  if (
    lowerName.endsWith(".xlsx") ||
    lowerMime.includes("spreadsheetml")
  ) {
    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return { questions: [], warnings: ["Workbook contains no sheets."] };
    }
    const rows: string[][] = [];
    sheet.eachRow((row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        while (cells.length < colNumber - 1) cells.push("");
        cells.push(String(cell.text ?? cell.value ?? "").trim());
      });
      if (cells.some((c) => c.length > 0)) rows.push(cells);
    });
    return parseTabularMcqs(rows);
  }

  if (lowerName.endsWith(".csv") || lowerMime === "text/csv") {
    const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
    return parseTabularMcqs(parseCsvRows(text));
  }

  if (
    lowerName.endsWith(".docx") ||
    lowerMime.includes("wordprocessingml")
  ) {
    const text = extractTextFromDocx(buffer);
    return parseMcqText(text);
  }

  if (lowerName.endsWith(".pdf") || lowerMime === "application/pdf") {
    const text = extractTextFromPdf(buffer);
    if (!text) {
      return {
        questions: [],
        warnings: [
          "Could not extract selectable text from this PDF. If it is a scanned image PDF, export it as a text PDF, DOCX, TXT, or CSV/XLSX.",
        ],
      };
    }
    return parseMcqText(text);
  }

  // Plain text / Markdown fallback
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  return parseMcqText(text);
}
