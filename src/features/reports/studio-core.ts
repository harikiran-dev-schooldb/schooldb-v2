import { academicClassRank, sortRoster, compareAcademicClasses } from "../../lib/roster-order.ts";
import { z } from "zod";

export const STUDIO_CATALOG = {
  attendance: { title: "Attendance support", source: "attendance/reports/low", columns: { student: "Student", admissionNo: "Admission no.", class: "Class", section: "Section", rollNo: "Roll no.", attended: "Attended sessions", sessions: "Recorded sessions", percentage: "Attendance %" }, numeric: ["attended", "sessions", "percentage"], groups: ["class", "section"] },
  fees: { title: "Outstanding fees", source: "fees/outstanding", columns: { student: "Student", admissionNo: "Admission no.", class: "Class", section: "Section", rollNo: "Roll no.", term: "Term", due: "Due date", payable: "Payable ₹", paid: "Paid ₹", outstanding: "Outstanding ₹" }, numeric: ["payable", "paid", "outstanding"], groups: ["class", "section", "term"] },
  academics: { title: "Subject performance", source: "exams", columns: { subject: "Subject", entries: "Scored entries", absent: "Absent entries", pending: "Pending entries", average: "Average %", pass: "Pass %" }, numeric: ["entries", "absent", "pending", "average", "pass"], groups: [] },
  admissions: { title: "Admissions follow-up", source: "admissions/pipeline", columns: { student: "Student", class: "Applying class", source: "Enquiry source", state: "Enquiry state", application: "Application status", created: "Enquiry date", pending: "Open contact tasks" }, numeric: ["pending"], groups: ["class", "source", "state", "application"] },
  management: { title: "Management summary", source: "management-analytics", columns: { area: "Area", metric: "Metric", value: "Value", basis: "Basis" }, numeric: ["value"], groups: ["area"] },
} as const;
export type StudioKind = keyof typeof STUDIO_CATALOG;
export type StudioRow = Record<string, string | number | null>;
export const studioConfigSchema = z.strictObject({
  kind: z.enum(["attendance", "fees", "academics", "admissions", "management"]),
  academicYearId: z.string().trim().min(1).max(100),
  syllabusId: z.string().trim().max(100).default(""),
  branchId: z.string().trim().max(100).default(""),
  classId: z.string().trim().max(100).default(""),
  sectionId: z.string().trim().max(100).default(""),
  from: z.iso.date(), to: z.iso.date(),
  columns: z.array(z.string().max(30)).min(1).max(12),
  groupBy: z.string().max(30).default(""),
  threshold: z.number().min(0).max(100).default(75),
  term: z.string().trim().max(100).default(""),
  sortBy: z.string().max(30).default(""),
  descending: z.boolean().default(false),
}).superRefine((value, ctx) => {
  const catalog = STUDIO_CATALOG[value.kind];
  const keys = Object.keys(catalog.columns);
  if (value.from > value.to) ctx.addIssue({ code: "custom", message: "From date must be before the to date." });
  if (value.sectionId && !value.classId) ctx.addIssue({ code: "custom", message: "Choose a class before a section." });
  if (value.kind === "admissions" && value.sectionId) ctx.addIssue({ code: "custom", message: "Enquiries support class filters, not enrolled sections." });
  if (new Set(value.columns).size !== value.columns.length || value.columns.some(key => !keys.includes(key))) ctx.addIssue({ code: "custom", message: "Choose valid, unique report columns." });
  if (value.groupBy && !(catalog.groups as readonly string[]).includes(value.groupBy)) ctx.addIssue({ code: "custom", message: "Choose a supported grouping." });
  if (value.sortBy && !keys.includes(value.sortBy)) ctx.addIssue({ code: "custom", message: "Choose a supported sort column." });
});
export type StudioConfig = z.infer<typeof studioConfigSchema>;
export type StudioSchedule = "NONE" | "WEEKLY" | "MONTHLY";

export function defaultStudioColumns(kind: StudioKind) { return Object.keys(STUDIO_CATALOG[kind].columns); }

export function schoolDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Scheduled reports run at 08:00 IST; monthly cadence uses the first day. */
export function nextStudioRun(schedule: StudioSchedule, now = new Date()) {
  if (schedule === "NONE") return null;
  const day = new Date(`${schoolDate(now)}T02:30:00Z`);
  if (schedule === "WEEKLY") day.setUTCDate(day.getUTCDate() + 7);
  else { day.setUTCDate(1); day.setUTCMonth(day.getUTCMonth() + 1); }
  return day;
}

export function scheduledStudioConfig(config: StudioConfig, now = new Date()): StudioConfig {
  const to = schoolDate(new Date(now.getTime() - 86_400_000));
  const span = Math.round((Date.parse(config.to) - Date.parse(config.from)) / 86_400_000);
  const from = new Date(`${to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - span);
  return { ...config, from: from.toISOString().slice(0, 10), to };
}

export function organizeStudioRows(rows: StudioRow[], config: StudioConfig) {
  const keys = [...new Set([config.groupBy, config.sortBy].filter(Boolean))];
  return (config.kind === "attendance" || config.kind === "fees" ? sortRoster(rows) : [...rows]).sort((a, b) => {
    for (const key of keys) {
      const av = a[key], bv = b[key];
      if (av == null || bv == null) { if (av !== bv) return av == null ? 1 : -1; continue; }
      const diff = key === "class" ? compareAcademicClasses(String(av), String(bv)) : typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), "en", { numeric: true });
      if (diff) return key === config.sortBy && config.descending && key !== config.groupBy ? -diff : diff;
    }
    return 0;
  });
}

export function studioTotals(rows: StudioRow[], config: StudioConfig) {
  // Rates and mixed-unit management values must never be added together.
  const additive: readonly string[] = { attendance: ["attended", "sessions"], fees: ["payable", "paid", "outstanding"], academics: ["entries", "absent", "pending"], admissions: ["pending"], management: [] }[config.kind];
  return Object.fromEntries(config.columns.filter(key => additive.includes(key)).map(key => [key, Math.round(rows.reduce((sum, r) => sum + (typeof r[key] === "number" ? r[key] as number : 0), 0) * 100) / 100]));
}

export function safeStudioCsvCell(value: string | number | null) {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
  return `"${text.replaceAll('"', '""')}"`;
}

const GRADE_TOKEN = /^(?:[1-9]|1[0-2])(?:st|nd|rd|th)?$|^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)$/;

function normalizeClassToken(value: string) {
  return value.toLowerCase().replace(/\b(?:class|grade|standard|std)\b/g, "").replace(/[^a-z0-9]/g, "");
}

/** Matches natural-language class names against school class labels (including Arabic ↔ Roman numerals 1–12). */
export function matchesRequestedClass(className: string, requested: string) {
  const actual = normalizeClassToken(className);
  const target = normalizeClassToken(requested);
  if (!actual || !target) return false;
  if (actual === target) return true;
  return GRADE_TOKEN.test(actual) && GRADE_TOKEN.test(target) && academicClassRank(actual) === academicClassRank(target);
}

export type ReportRequest = { kind: StudioKind; className?: string; sectionName?: string; threshold?: number; period?: "MONTH" | "LAST_MONTH" | "TODAY" | "YEAR"; from?: string; to?: string };
/** A constrained request parser: unsupported instructions require explicit filter selection. */
export function parseReportRequest(question: string): ReportRequest | null {
  const q = question.trim().toLowerCase();
  if (!q || q.length > 300 || /\b(delete|send|approve|reject|modify|sql|password|phone|email|aadhaar|address)\b/.test(q)) return null;
  const kinds: StudioKind[] = [];
  if (/\b(attendance|absent|absences)\b/.test(q)) kinds.push("attendance");
  if (/\b(fees?|dues|outstanding|collections?)\b/.test(q)) kinds.push("fees");
  if (/\b(exams?|academics?|marks|subjects?|performance)\b/.test(q.replace(/\bacademic year\b/g, "year"))) kinds.push("academics");
  if (/\b(admissions?|enquir(?:y|ies)|conversion)\b/.test(q)) kinds.push("admissions");
  if (/\b(management|overview|school summary|monthly summary)\b/.test(q)) kinds.push("management");
  if (kinds.length !== 1) return null;
  if (/\b(collections?|payments?|individual|girls|boys|gender|religion|caste|rank|failed|passed)\b/.test(q)) return null;
  // Do not silently ignore unsupported filters, student lookups or comparisons.
  if (/\b(compare|versus|improv|declin|student named|named|top\s+\d|term\s+\w|last\s+\d|yesterday|week|quarter)\w*\b/.test(q)) return null;
  const dates = q.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  if (dates.length !== 0 && dates.length !== 2) return null;
  const threshold = q.match(/(?:below|under|less than)\s+(\d+(?:\.\d+)?)\s*%?/);
  if (threshold && (kinds[0] !== "attendance" || Number(threshold[1]) > 100)) return null;
  const cls = q.match(/\bclass\s+([a-z0-9-]+)(?:\s+section\s+([a-z0-9-]+))?/);
  const section = q.match(/\bsection\s+([a-z0-9-]+)/);
  if (section && !cls) return null;
  const remaining = q.replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/\bclass\s+[a-z0-9-]+(?:\s+section\s+[a-z0-9-]+)?/g, " ")
    .replace(/\bsection\s+[a-z0-9-]+/g, " ")
    .replace(/(?:below|under|less than)\s+\d+(?:\.\d+)?\s*%?/g, " ")
    .replace(/\b(show|generate|create|prepare|give|please|me|a|an|the|of|for|my|our|report|reports|students?|which|need|support|with|who|have|low|attendance|absent|absences|fees?|dues|outstanding|exams?|academic|marks|subjects?|performance|admissions?|enquiry|enquiries|conversion|management|overview|school|summary|monthly|this|last|month|today|year|from|to|between|and|in)\b/g, " ")
    .replace(/[\s?.!,]/g, "");
  if (remaining) return null;
  return { kind: kinds[0], className: cls?.[1], sectionName: cls?.[2] ?? section?.[1], threshold: threshold ? Number(threshold[1]) : undefined,
    period: /\blast month\b/.test(q) ? "LAST_MONTH" : /\bthis month\b/.test(q) ? "MONTH" : /\btoday\b/.test(q) ? "TODAY" : /\b(?:this|academic) year\b/.test(q) ? "YEAR" : undefined,
    from: dates[0], to: dates[1] };
}
