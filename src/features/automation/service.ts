import { z } from "zod";

import type { AutomationRule, AutomationTriggerType } from "@/generated/prisma/client";
import { queueAutomatedWhatsappAlert } from "@/features/whatsapp/service";
import { deliverAnnouncementPushDurably } from "@/features/notifications/push-queue";
import { prisma } from "@/lib/prisma";
import { automationDayKey, automationDedupeKey, automationHour, isAutomationQuietHour } from "./core";

export const automationRuleSchema = z.object({
  name: z.string().trim().min(3).max(160),
  trigger: z.enum(["ATTENDANCE_ABSENT", "FEE_OVERDUE", "ADMISSION_INCOMPLETE", "LEAVE_REQUEST_PENDING", "EXAM_RESULTS_PUBLISHED"]),
  enabled: z.boolean().default(true),
  requiresApproval: z.boolean().default(false),
  channels: z.array(z.enum(["IN_APP", "PUSH", "EMAIL", "WHATSAPP"])).min(1).max(4),
  scheduleHour: z.number().int().min(0).max(23),
  quietHoursStart: z.number().int().min(0).max(23),
  quietHoursEnd: z.number().int().min(0).max(23),
  maxRetries: z.number().int().min(1).max(5),
  templateTitle: z.string().trim().min(3).max(180),
  templateBody: z.string().trim().min(3).max(2000),
});

type Candidate = { entityId: string; studentId?: string; recipientUserId?: string; studentName?: string };

function inQuietHours(rule: Pick<AutomationRule, "quietHoursStart" | "quietHoursEnd">, date = new Date()) {
  return isAutomationQuietHour(rule.quietHoursStart, rule.quietHoursEnd, automationHour(date));
}

function render(template: string, candidate: Candidate) {
  return template.replaceAll("{{student}}", candidate.studentName || "Student");
}

async function recipientsForStudents(schoolId: string, studentIds: string[]) {
  if (!studentIds.length) return new Map<string, string[]>();
  const links = await prisma.parentStudentLink.findMany({
    where: { schoolId, active: true, studentId: { in: studentIds } },
    select: { studentId: true, parentUserId: true },
  });
  const result = new Map<string, string[]>();
  for (const link of links) result.set(link.studentId, [...(result.get(link.studentId) ?? []), link.parentUserId]);
  return result;
}

async function candidatesFor(rule: AutomationRule): Promise<Candidate[]> {
  const today = new Date(`${automationDayKey()}T00:00:00.000+05:30`);
  if (rule.trigger === "ATTENDANCE_ABSENT") {
    const rows = await prisma.attendance.findMany({
      where: { schoolId: rule.schoolId, status: "ABSENT", session: { attendanceDate: today } },
      select: { id: true, studentId: true, student: { select: { fullName: true } } }, take: 1000,
    });
    return rows.map((row) => ({ entityId: row.id, studentId: row.studentId, studentName: row.student.fullName ?? "Student" }));
  }
  if (rule.trigger === "FEE_OVERDUE") {
    const rows = await prisma.studentFeeInstallment.findMany({
      where: { dueDate: { lt: today }, status: { in: ["PENDING", "PARTIAL"] }, studentFeeItem: { studentFee: { schoolId: rule.schoolId, active: true } } },
      select: { id: true, studentFeeItem: { select: { studentFee: { select: { studentEnrollment: { select: { studentId: true, student: { select: { fullName: true } } } } } } } } }, take: 1000,
    });
    return rows.map((row) => ({ entityId: row.id, studentId: row.studentFeeItem.studentFee.studentEnrollment.studentId, studentName: row.studentFeeItem.studentFee.studentEnrollment.student.fullName ?? "Student" }));
  }
  if (rule.trigger === "ADMISSION_INCOMPLETE") {
    const rows = await prisma.admissionApplication.findMany({ where: { schoolId: rule.schoolId, status: { in: ["DRAFT", "SUBMITTED"] } }, select: { id: true, studentName: true }, take: 500 });
    const admins = await prisma.membership.findMany({ where: { schoolId: rule.schoolId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"] } }, select: { userId: true } });
    return rows.flatMap((row) => admins.map((admin) => ({ entityId: row.id, recipientUserId: admin.userId, studentName: row.studentName })));
  }
  if (rule.trigger === "LEAVE_REQUEST_PENDING") {
    const rows = await prisma.leaveRequest.findMany({ where: { schoolId: rule.schoolId, status: "PENDING" }, select: { id: true, studentId: true, student: { select: { fullName: true } } }, take: 500 });
    const admins = await prisma.membership.findMany({ where: { schoolId: rule.schoolId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } }, select: { userId: true } });
    return rows.flatMap((row) => admins.map((admin) => ({ entityId: row.id, studentId: row.studentId, recipientUserId: admin.userId, studentName: row.student.fullName ?? "Student" })));
  }
  const exams = await prisma.exam.findMany({ where: { schoolId: rule.schoolId, status: "PUBLISHED", updatedAt: { gte: new Date(Date.now() - 7 * 86400000) } }, select: { id: true, name: true }, take: 50 });
  return exams.map((exam) => ({ entityId: exam.id, studentName: exam.name }));
}

export async function evaluateAutomationRule(ruleId: string) {
  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!rule || !rule.enabled) return null;
  const run = await prisma.automationRun.create({ data: { schoolId: rule.schoolId, ruleId: rule.id } });
  try {
    const baseCandidates = await candidatesFor(rule);
    const studentRecipients = await recipientsForStudents(rule.schoolId, baseCandidates.flatMap((item) => item.studentId ? [item.studentId] : []));
    const actions = baseCandidates.flatMap((candidate) => rule.channels.flatMap((channel) => {
      if (channel === "EMAIL" && candidate.studentId && !candidate.recipientUserId) {
        return (studentRecipients.get(candidate.studentId) ?? []).map((recipientUserId) => ({ candidate, channel, recipientUserId }));
      }
      return [{ candidate, channel, recipientUserId: candidate.recipientUserId }];
    }));
    const date = automationDayKey();
    await prisma.automationAction.createMany({ data: actions.map(({ candidate, channel, recipientUserId }) => ({
      schoolId: rule.schoolId, ruleId: rule.id, runId: run.id, channel,
      studentId: candidate.studentId, recipientUserId, sourceEntityId: candidate.entityId,
      status: rule.requiresApproval ? "PENDING_APPROVAL" : "QUEUED",
      dedupeKey: automationDedupeKey({ ruleId: rule.id, date, entityId: candidate.entityId, channel, recipientId: recipientUserId }),
    })), skipDuplicates: true });
    await prisma.automationRule.update({ where: { id: rule.id }, data: { lastEvaluatedAt: new Date() } });
    if (!rule.requiresApproval && !inQuietHours(rule)) await processAutomationActions(run.id);
    await prisma.automationRun.update({ where: { id: run.id }, data: { candidateCount: baseCandidates.length } });
    return refreshAutomationRun(run.id);
  } catch (error) {
    return prisma.automationRun.update({ where: { id: run.id }, data: { status: "FAILED", error: (error instanceof Error ? error.message : "Automation failed").slice(0, 1000), completedAt: new Date() } });
  }
}

async function refreshAutomationRun(runId: string) {
  const counts = await prisma.automationAction.groupBy({ by: ["status"], where: { runId }, _count: true });
  const count = (status: string) => counts.find((item) => item.status === status)?._count ?? 0;
  const delivered = count("DELIVERED");
  const skipped = count("SKIPPED");
  const failed = count("FAILED");
  const pending = count("QUEUED") + count("PENDING_APPROVAL");
  return prisma.automationRun.update({ where: { id: runId }, data: {
    deliveredCount: delivered, skippedCount: skipped, failedCount: failed,
    status: pending ? "RUNNING" : failed ? (delivered || skipped ? "PARTIAL" : "FAILED") : "COMPLETED",
    completedAt: pending ? null : new Date(),
  } });
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!process.env.RESEND_API_KEY || !process.env.AUTH_EMAIL_FROM) throw new Error("Resend email delivery is not configured.");
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.AUTH_EMAIL_FROM, to: [to], subject, text }) });
  if (!response.ok) throw new Error(`Resend rejected the message (${response.status}).`);
}

function whatsappSource(trigger: AutomationTriggerType) {
  if (trigger === "ATTENDANCE_ABSENT") return "ATTENDANCE" as const;
  if (trigger === "FEE_OVERDUE") return "FEE_DUE" as const;
  if (trigger === "EXAM_RESULTS_PUBLISHED") return "RESULT" as const;
  return null;
}

function preferenceField(trigger: AutomationTriggerType): "attendance" | "fees" | "exams" | "leaveUpdates" | "announcements" {
  if (trigger === "ATTENDANCE_ABSENT") return "attendance";
  if (trigger === "FEE_OVERDUE") return "fees";
  if (trigger === "EXAM_RESULTS_PUBLISHED") return "exams";
  if (trigger === "LEAVE_REQUEST_PENDING") return "leaveUpdates";
  return "announcements";
}

export async function processAutomationActions(runId?: string, limit = 100) {
  const actions = await prisma.automationAction.findMany({ where: { ...(runId ? { runId } : {}), status: { in: ["QUEUED", "FAILED"] }, nextAttemptAt: { lte: new Date() } }, include: { rule: true, recipient: { select: { email: true } }, student: { select: { fullName: true } } }, orderBy: { createdAt: "asc" }, take: limit });
  let delivered = 0;
  for (const action of actions) {
    if (inQuietHours(action.rule)) continue;
    const claimed = await prisma.automationAction.updateMany({ where: { id: action.id, status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: action.rule.maxRetries } }, data: { attempts: { increment: 1 }, status: "QUEUED", error: null } });
    if (!claimed.count) continue;
    const candidate = { entityId: action.id, studentName: action.student?.fullName ?? undefined };
    const title = render(action.rule.templateTitle, candidate);
    const body = render(action.rule.templateBody, candidate);
    try {
      if (action.channel === "EMAIL") {
        if (!action.recipient?.email) throw new Error("Recipient has no email address.");
        const preferences = action.recipientUserId ? await prisma.notificationPreference.findUnique({ where: { schoolId_userId: { schoolId: action.schoolId, userId: action.recipientUserId } } }) : null;
        if (preferences && !preferences[preferenceField(action.rule.trigger)]) {
          await prisma.automationAction.update({ where: { id: action.id }, data: { status: "SKIPPED", error: "Recipient disabled this notification category." } });
          continue;
        }
        await sendEmail(action.recipient.email, title, body);
      } else if (action.channel === "WHATSAPP") {
        const sourceType = whatsappSource(action.rule.trigger);
        if (!sourceType || !action.studentId) throw new Error("No approved WhatsApp template is available for this trigger.");
        const queued = await queueAutomatedWhatsappAlert({ schoolId: action.schoolId, automationKey: action.dedupeKey, sourceType, sourceId: action.id, title, message: body, studentIds: [action.studentId], targetLabel: action.student?.fullName ?? "Student" });
        if (!queued) throw new Error("WhatsApp automation is disabled or its approved template is missing.");
      } else {
        const adminAlert = action.rule.trigger === "ADMISSION_INCOMPLETE" || action.rule.trigger === "LEAVE_REQUEST_PENDING";
        const audienceKey = adminAlert ? `administrators:${action.sourceEntityId}` : action.studentId ?? action.sourceEntityId;
        const announcementKey = `automation:${action.ruleId}:${automationDayKey(action.createdAt)}:${audienceKey}`;
        const announcement = await prisma.announcement.upsert({ where: { dedupeKey: announcementKey }, update: {}, create: { schoolId: action.schoolId, title, body, category: action.rule.trigger === "FEE_OVERDUE" ? "FEES" : action.rule.trigger === "ATTENDANCE_ABSENT" ? "ATTENDANCE" : "GENERAL", priority: "IMPORTANT", targetType: adminAlert ? "ADMIN" : action.studentId ? "STUDENT" : "SCHOOL", targetId: adminAlert ? null : action.studentId, targetLabel: adminAlert ? "School administrators" : action.student?.fullName ?? "School community", sourceType: "AUTOMATION", sourceId: action.ruleId, dedupeKey: announcementKey, createdBy: "SYSTEM", publishedAt: new Date() } });
        if (action.channel === "PUSH") await deliverAnnouncementPushDurably(announcement);
      }
      await prisma.automationAction.update({ where: { id: action.id }, data: { status: "DELIVERED", deliveredAt: new Date() } });
      delivered += 1;
    } catch (error) {
      const final = action.attempts + 1 >= action.rule.maxRetries;
      await prisma.automationAction.update({ where: { id: action.id }, data: { status: "FAILED", error: (error instanceof Error ? error.message : "Delivery failed").slice(0, 1000), nextAttemptAt: new Date(Date.now() + (final ? 24 * 3600000 : 15 * 60000)) } });
    }
  }
  const runIds = [...new Set(actions.map((action) => action.runId))];
  for (const affectedRunId of runIds) await refreshAutomationRun(affectedRunId);
  return { selected: actions.length, delivered };
}

export async function evaluateDueAutomationRules() {
  const hour = automationHour();
  const today = automationDayKey();
  const rules = await prisma.automationRule.findMany({ where: { enabled: true, scheduleHour: hour }, take: 100 });
  let evaluated = 0;
  for (const rule of rules) {
    if (rule.lastEvaluatedAt && automationDayKey(rule.lastEvaluatedAt) === today) continue;
    await evaluateAutomationRule(rule.id);
    evaluated += 1;
  }
  return { selected: rules.length, evaluated };
}
