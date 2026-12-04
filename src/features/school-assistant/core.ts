export const TOPICS = ["overview", "attendance", "fees", "academics", "admissions", "workflows", "students"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABELS: Record<Topic, string> = {
  overview: "School overview", attendance: "Attendance", fees: "Fee collection",
  academics: "Academic performance", admissions: "Admissions", workflows: "Pending work", students: "Student strength",
};

export type Fact = { label: string; value: string; detail?: string };
export type AnswerSection = { topic: Exclude<Topic, "overview">; facts: Fact[]; note: string; route: string };

export function identifyTopic(question: string): Topic | null {
  const value = question.trim().toLowerCase();
  if (!value || value.length > 300 || /\b(delete|remove|update|modify|change|approve|reject|send|publish|create|transfer|export|password|phone|email|aadhaar|aadhar|apaar|pen number|address|sql|secret|token)\b/.test(value)) return null;
  if (/\b(overview|summary|summarize|summarise|school health)\b/.test(value)) return "overview";
  const matches: Topic[] = [];
  if (/\b(attendance|absent|absence|absences|absenteeism)\b/.test(value)) matches.push("attendance");
  if (/\b(fee|fees|payment|payments|collection|collections|outstanding|dues)\b/.test(value)) matches.push("fees");
  if (/\b(exam|exams|marks|result|results|academic|academics|subject|subjects|performance)\b/.test(value)) matches.push("academics");
  if (/\b(admission|admissions|application|applications|enquiries)\b/.test(value)) matches.push("admissions");
  if (/\b(workflow|workflows|intervention|interventions|tasks|pending work|attention|follow-up|follow-ups)\b/.test(value)) matches.push("workflows");
  if (/\b(enrollment|enrolment|strength|headcount)\b/.test(value) || (/\b(students|student)\b/.test(value) && !matches.length)) matches.push("students");
  return matches.length === 1 ? matches[0] : null;
}

export function permittedTopics(topic: Topic, allowed: ReadonlySet<Topic>): Exclude<Topic, "overview">[] {
  const requested = topic === "overview" ? TOPICS.filter(t => t !== "overview") : [topic];
  return requested.filter((t): t is Exclude<Topic, "overview"> => t !== "overview" && allowed.has(t));
}

// Provider input is constructed from an allowlisted topic, never from user text or school data.
export function guidanceInput(topic: unknown): string | null {
  if (typeof topic !== "string" || !(TOPICS as readonly string[]).includes(topic)) return null;
  return "Generic school administrator checklist topic: " + topic;
}

export function formatMetric(value: number, kind: "count" | "percent" | "money" = "count") {
  if (!Number.isFinite(value) || value < 0) return "Unavailable";
  if (kind === "money") return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value) + (kind === "percent" ? "%" : "");
}
