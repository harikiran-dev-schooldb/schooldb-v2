"use server";

import { requireRole } from "@/lib/auth";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";
import { consumeRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { getCachedSchoolReport } from "@/features/reports/analytics-cache";
import { formatMetric, guidanceInput, identifyTopic, permittedTopics, type AnswerSection, type Topic } from "./core";

async function actorFor(slug: string) {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) ||
      !hasModuleAccess(actor, "REPORTS", "VIEW") ||
      !isRouteAllowed(actor.school, "management-analytics") || !isMemberRouteAllowed(actor, "management-analytics")) {
    throw new Error("School analytics administrator access required.");
  }
  return actor;
}

const sources = {
  attendance: { route: "attendance/reports/low", module: "ATTENDANCE" },
  fees: { route: "fees/outstanding", module: "FEES" },
  academics: { route: "exams", module: "LEARNING" },
  admissions: { route: "admissions/reviews", module: "ADMISSIONS" },
  workflows: { route: "strategic-workflows", module: "SUPPORT" },
  students: { route: "students", module: "STUDENTS" },
} as const satisfies Record<Exclude<Topic, "overview">, { route: string; module: StaffPermissionModule }>;

export async function askSchoolAssistant(slug: string, question: string, includeGuidance: boolean) {
  const actor = await actorFor(slug);
  if (typeof question !== "string" || typeof includeGuidance !== "boolean") throw new Error("Invalid question.");
  const topic = identifyTopic(question);
  if (!topic) return { kind: "unsupported" as const };
  const allowed = new Set<Topic>();
  for (const [key, source] of Object.entries(sources)) {
    if (isRouteAllowed(actor.school, source.route) && isMemberRouteAllowed(actor, source.route) &&
        hasModuleAccess(actor, source.module, "VIEW")) allowed.add(key as Topic);
  }
  const topics = permittedTopics(topic, allowed);
  if (!topics.length) return { kind: "restricted" as const };
  const rate = await consumeRateLimit("school-assistant-read", actor.schoolId + ":" + actor.userId, 15, 60000);
  if (!rate.allowed) return { kind: "limited" as const };
  const report = topics.some(t => t !== "workflows") ? await getCachedSchoolReport(actor.schoolId, {}) : null;
  const sections: AnswerSection[] = [];
  const add = (t: AnswerSection["topic"], facts: AnswerSection["facts"], note: string) =>
    sections.push({ topic: t, facts, note, route: sources[t].route });
  const n = formatMetric;
  for (const t of topics) {
    if (t === "workflows") {
      const where = { schoolId: actor.schoolId, status: { notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[] } };
      const [open, overdue, interventions] = await Promise.all([
        prisma.strategicWorkflow.count({ where }),
        prisma.strategicWorkflow.count({ where: { ...where, dueAt: { lt: new Date() } } }),
        prisma.strategicWorkflow.count({ where: { ...where, type: "EARLY_WARNING" } }),
      ]);
      add(t, [{ label: "Open workflows", value: n(open) }, { label: "Overdue workflows", value: n(overdue) }, { label: "Open student interventions", value: n(interventions) }],
        "Current school-wide workflow counts across academic years. Categories can overlap. Review the existing workspaces before taking action.");
      continue;
    }
    if (!report) {
      add(t, [], "No active academic year is available.");
      continue;
    }
    if (t === "attendance") {
      add(t, [{ label: "Attendance", value: report.attendance.total > 0 ? n(report.attendance.percentage, "percent") : "No recorded attendance" },
        { label: "Students below school threshold", value: report.attendance.total > 0 ? n(report.attendance.lowCount) : "Unavailable" },
        { label: "School threshold", value: n(report.settings.lowAttendanceThreshold, "percent") },
        { label: "Attendance sessions", value: n(report.attendance.sessions) }],
        "Selected report period. " + report.attendance.countingRule + ". Open the attendance report to review authorized student details and sample sizes.");
    } else if (t === "fees") {
      add(t, [{ label: "Outstanding fees", value: n(report.fees.outstanding, "money"), detail: "Academic-year ledger" },
        { label: "Fees collected", value: n(report.fees.collected, "money"), detail: "Report period" },
        { label: "Overdue installment count", value: n(report.fees.overdueAlert.count) }],
        "Outstanding balances are academic-year ledger amounts; collections use the report period. Verify against the fee workspace before contacting families.");
    } else if (t === "academics") {
      add(t, [{ label: "Recorded mark entries", value: n(report.academics.marks) },
        ...report.academics.subjects.map(s => ({ label: s.name, value: n(s.averagePercentage, "percent"), detail: n(s.entries) + " scored entries" }))],
        "Recorded exam marks in the report period, not necessarily published results. Up to ten subjects from the existing analytics report are shown; this is not a complete ranking or an official result.");
    } else if (t === "admissions") {
      add(t, [{ label: "Applications in report period", value: n(report.admissions.total) },
        { label: "Under review", value: n(report.admissions.underReview) }, { label: "Approved", value: n(report.admissions.approved) }],
        "Application counts for the report scope, grouped by current status. Open the admissions workspace to verify pending reviews.");
    } else if (t === "students") {
      add(t, [{ label: "Active enrolled students", value: n(report.students.total) },
        ...report.students.classes.slice(0, 12).map(c => ({ label: c.name, value: n(c.count) }))],
        "Active academic-year enrollment. Up to twelve classes shown; the total includes all classes.");
    }
  }
  let guidance: string | null = null;
  let guidanceStatus: "not_requested" | "unavailable" | "generated" = "not_requested";
  if (includeGuidance) {
    guidanceStatus = "unavailable";
    const key = process.env.OPENAI_API_KEY;
    const model = process.env.SCHOOL_ASSISTANT_AI_MODEL;
    const input = guidanceInput(topic);
    if (process.env.SCHOOL_ASSISTANT_AI_ENABLED === "true" && key && model && input) {
      const userLimit = await consumeRateLimit("school-assistant-ai", actor.schoolId + ":" + actor.userId, 3, 60000);
      const schoolLimit = await consumeRateLimit("school-assistant-ai-school", actor.schoolId, 30, 86400000);
      if (userLimit.allowed && schoolLimit.allowed) {
        try {
          const response = await fetch("https://api.openai.com/v1/responses", {
            method: "POST",
            headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              model, store: false, max_output_tokens: 250, input,
              instructions: "Give a short generic administrator review checklist about the topic, in plain English. You have no school data. Do not invent facts, numbers or legal requirements. Do not recommend punishment, automatic messages, grading or decisions about individual students. Suggest human verification and supportive next steps. No links or personal data.",
            }),
          });
          if (response.ok) {
            const payload = await response.json() as { output?: { content?: { type?: string; text?: string }[] }[] };
            guidance = (payload.output ?? []).flatMap(o => o.content ?? []).filter(c => c.type === "output_text").map(c => c.text ?? "").join("\n").trim().slice(0, 1600) || null;
            if (guidance) guidanceStatus = "generated";
          }
        } catch { /* Local factual answers remain available. */ }
      }
    }
  }
  return { kind: "answer" as const, topic, sections, guidance, guidanceStatus,
    scope: report ? { academicYear: report.scope.academicYearName, from: report.scope.from, to: report.scope.to, generatedAt: report.scope.generatedAt } : null,
    generatedAt: new Date().toISOString(),
  };
}
