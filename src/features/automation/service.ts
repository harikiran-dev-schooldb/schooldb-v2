import { z } from "zod";

import type { AutomationRule, AutomationTriggerType } from "@/generated/prisma/client";
import { queueAutomatedWhatsappAlert } from "@/features/whatsapp/service";
import { deliverAnnouncementPushDurably } from "@/features/notifications/push-queue";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed, isAdmissionsOnlySchool, type RouteAccessConfig } from "@/lib/route-access";
import { automationDateCutoff, candidateThresholdMet, automationClaimAvailable, automationDayKey, automationDedupeKey, automationDue, automationHour, isAutomationQuietHour } from "./core";

export const automationRuleSchema = z.strictObject({
  name: z.string().trim().min(3).max(160),
  trigger: z.enum(["ATTENDANCE_ABSENT", "FEE_OVERDUE", "ADMISSION_INCOMPLETE", "LEAVE_REQUEST_PENDING", "EXAM_RESULTS_PUBLISHED"]),
  enabled: z.boolean().optional(),
  requiresApproval: z.boolean().optional(),
  channels: z.array(z.enum(["IN_APP", "PUSH", "EMAIL", "WHATSAPP"])).min(1).max(4),
  scheduleHour: z.number().int().min(0).max(8),
  minimumOverdueDays: z.number().int().min(1).max(365).optional(),
  minimumCandidates: z.number().int().min(1).max(1000).optional(),
  quietHoursStart: z.number().int().min(0).max(23),
  quietHoursEnd: z.number().int().min(0).max(23),
  maxRetries: z.number().int().min(1).max(5),
  templateTitle: z.string().trim().min(3).max(180),
  templateBody: z.string().trim().min(3).max(2000),
});

type Candidate = { entityId: string; studentId?: string; recipientUserId?: string; studentName?: string };

const triggerRoutes: Record<AutomationTriggerType,string> = {
  ATTENDANCE_ABSENT:"attendance",FEE_OVERDUE:"fees/outstanding",ADMISSION_INCOMPLETE:"admissions",
  LEAVE_REQUEST_PENDING:"leave-requests",EXAM_RESULTS_PUBLISHED:"exams",
};

function enabledForSchool(rule: Pick<AutomationRule,"trigger"|"enabled">, school: RouteAccessConfig & {automationPaused: boolean}) {
  return rule.enabled && !school.automationPaused && !isAdmissionsOnlySchool(school) &&
    isRouteAllowed(school,"automations") && isRouteAllowed(school,triggerRoutes[rule.trigger]);
}

function inQuietHours(rule: Pick<AutomationRule, "quietHoursStart" | "quietHoursEnd">, date = new Date()) {
  return isAutomationQuietHour(rule.quietHoursStart, rule.quietHoursEnd, automationHour(date));
}

function render(template: string, candidate: Candidate) {
  return template.replaceAll("{{student}}", candidate.studentName || "Student");
}

async function recipientsForStudents(schoolId: string, studentIds: string[]) {
  if (!studentIds.length) return new Map<string, string[]>();
  const links = await prisma.parentStudentLink.findMany({
    where: { schoolId, active: true, studentId: { in: studentIds }, student: {schoolId,status:"ACTIVE"} },
    select: { studentId: true, parentUserId: true },
  });
  const result = new Map<string, string[]>();
  for (const link of links) result.set(link.studentId, [...(result.get(link.studentId) ?? []), link.parentUserId]);
  return result;
}

async function candidatesFor(rule: AutomationRule): Promise<Candidate[]> {
  const today = automationDateCutoff(new Date(),0);
  if (rule.trigger === "ATTENDANCE_ABSENT") {
    const rows = await prisma.attendance.findMany({
      where: { schoolId: rule.schoolId, status: "ABSENT", student: {schoolId:rule.schoolId,status:"ACTIVE"}, session: { schoolId:rule.schoolId, attendanceDate: today } },
      select: { id: true, studentId: true, student: { select: { fullName: true } } }, take: 1000,
    });
    return rows.map((row) => ({ entityId: row.id, studentId: row.studentId, studentName: row.student.fullName ?? "Student" }));
  }
  if (rule.trigger === "FEE_OVERDUE") {
    const rows = await prisma.studentFeeInstallment.findMany({
      where: { dueDate: { lte: automationDateCutoff(new Date(),rule.minimumOverdueDays) }, status: { in: ["PENDING", "PARTIAL"] }, studentFeeItem: { studentFee: { schoolId: rule.schoolId, active: true, studentEnrollment: {schoolId:rule.schoolId,active:true,student:{schoolId:rule.schoolId,status:"ACTIVE"}} } } },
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
  const exams = await prisma.exam.findMany({ where: { schoolId: rule.schoolId, active:true, status: "COMPLETED", updatedAt: { gte: new Date(Date.now() - 7 * 86400000) } }, select: { id: true, name: true }, take: 50 });
  return exams.map((exam) => ({ entityId: exam.id, studentName: exam.name }));
}

export async function previewAutomationRule(schoolId: string, ruleId: string) {
  const rule = await prisma.automationRule.findFirst({where:{id:ruleId,schoolId},include:{school:true}});
  if (!rule || !isRouteAllowed(rule.school,triggerRoutes[rule.trigger])) return null;
  const candidates = await candidatesFor(rule);
  return { candidates: candidates.length, meetsCondition:candidateThresholdMet(candidates.length,rule.minimumCandidates), minimumCandidates:rule.minimumCandidates, channels: rule.channels, enabled: rule.enabled,
    paused: rule.school.automationPaused, requiresApproval: rule.requiresApproval,
    note: "Candidate rows only; recipient preferences, deduplication and provider checks apply at delivery. Preview creates no records or messages." };
}

export async function evaluateAutomationRule(ruleId: string) {
  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId },include:{school:true} });
  if (!rule || !enabledForSchool(rule,rule.school)) return null;
  const run = await prisma.automationRun.create({ data: { schoolId: rule.schoolId, ruleId: rule.id } });
  try {
    const baseCandidates = await candidatesFor(rule);
    if (!candidateThresholdMet(baseCandidates.length,rule.minimumCandidates)) {
      await prisma.automationRule.update({where:{id:rule.id},data:{lastEvaluatedAt:new Date()}});
      return prisma.automationRun.update({where:{id:run.id},data:{candidateCount:baseCandidates.length,status:"COMPLETED",completedAt:new Date()}});
    }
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
    // Evaluation queues only. A single worker processes eligible actions later.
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

async function sendEmail(to: string, subject: string, text: string, key: string) {
  if (!process.env.RESEND_API_KEY || !process.env.AUTH_EMAIL_FROM) throw new Error("Resend email delivery is not configured.");
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ from: process.env.AUTH_EMAIL_FROM, to: [to], subject, text }) });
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

// Revalidate the source immediately before any delivery. A payment, correction,
// cancellation or tenant/role revocation after evaluation must not send a stale alert.
async function sourceStillValid(action: {schoolId:string;sourceEntityId:string;studentId:string|null;createdAt:Date;rule:AutomationRule}) {
  const {schoolId,sourceEntityId,studentId,rule}=action;
  if(rule.trigger==="ATTENDANCE_ABSENT") {
    if(!studentId||automationDayKey(action.createdAt)!==automationDayKey())return false;
    return !!await prisma.attendance.findFirst({where:{id:sourceEntityId,schoolId,studentId,status:"ABSENT",session:{schoolId,attendanceDate:automationDateCutoff(new Date(),0)},student:{schoolId,status:"ACTIVE"}},select:{id:true}});
  }
  if(rule.trigger==="FEE_OVERDUE") return !!studentId&&!!await prisma.studentFeeInstallment.findFirst({where:{id:sourceEntityId,dueDate:{lte:automationDateCutoff(new Date(),rule.minimumOverdueDays)},status:{in:["PENDING","PARTIAL"]},studentFeeItem:{studentFee:{schoolId,active:true,studentEnrollment:{schoolId,studentId,active:true,student:{schoolId,status:"ACTIVE"}}}}},select:{id:true}});
  if(rule.trigger==="ADMISSION_INCOMPLETE") return !!await prisma.admissionApplication.findFirst({where:{id:sourceEntityId,schoolId,status:{in:["DRAFT","SUBMITTED"]}},select:{id:true}});
  if(rule.trigger==="LEAVE_REQUEST_PENDING") return !!studentId&&!!await prisma.leaveRequest.findFirst({where:{id:sourceEntityId,schoolId,studentId,status:"PENDING",student:{schoolId,status:"ACTIVE"}},select:{id:true}});
  return !!await prisma.exam.findFirst({where:{id:sourceEntityId,schoolId,active:true,status:"COMPLETED",updatedAt:{gte:new Date(Date.now()-7*86400000)}},select:{id:true}});
}

export async function processAutomationActions(runId?: string, limit = 100) {
  const actions = await prisma.automationAction.findMany({ where: { ...(runId ? { runId } : {}), status: { in: ["QUEUED", "FAILED"] }, nextAttemptAt: { lte: new Date() }, rule: {enabled:true,school:{automationPaused:false}}, OR:[1,2,3,4,5].map(maxRetries=>({attempts:{lt:maxRetries},rule:{maxRetries}})) }, include: { rule: {include:{school:true}}, recipient: { select: { email: true } }, student: { select: { fullName: true, schoolId:true,status:true } } }, orderBy: { createdAt: "asc" }, take: limit });
  let delivered = 0;
  for (const action of actions) {
    const now = new Date();
    if (action.schoolId !== action.rule.schoolId || !enabledForSchool(action.rule,action.rule.school) || inQuietHours(action.rule,now)) continue;
    if (!automationClaimAvailable({enabled:action.rule.enabled,paused:action.rule.school.automationPaused,attempts:action.attempts,maxRetries:action.rule.maxRetries,nextAttemptAt:action.nextAttemptAt,status:action.status},now)) continue;
    // Atomic attempt/lease comparison prevents overlapping workers claiming the same delivery.
    const claimed = await prisma.automationAction.updateMany({ where: { id: action.id, schoolId:action.schoolId,
      status: action.status, attempts: action.attempts, nextAttemptAt: { lte: now },
      rule: {enabled:true,school:{automationPaused:false}} },
      data: { attempts: { increment: 1 }, status: "QUEUED", nextAttemptAt: new Date(now.getTime()+5*60_000), error: null } });
    if (!claimed.count) continue;
    const candidate = { entityId: action.id, studentName: action.student?.fullName ?? undefined };
    const title = render(action.rule.templateTitle, candidate);
    const body = render(action.rule.templateBody, candidate);
    try {
      const current = await prisma.automationRule.findFirst({where:{id:action.ruleId,schoolId:action.schoolId},include:{school:true}});
      if (!current || !enabledForSchool(current,current.school)) {
        await prisma.automationAction.updateMany({where:{id:action.id,schoolId:action.schoolId,attempts:action.attempts+1},data:{attempts:{decrement:1},nextAttemptAt:now}});
        continue;
      }
      if (!await sourceStillValid({...action,rule:current})) {
        await prisma.automationAction.update({where:{id:action.id},data:{status:"SKIPPED",error:"Source is no longer eligible."}});
        continue;
      }
      if (action.studentId && (!action.student || action.student.schoolId !== action.schoolId || action.student.status !== "ACTIVE")) {
        await prisma.automationAction.update({where:{id:action.id},data:{status:"SKIPPED",error:"Student is no longer accessible."}});
        continue;
      }
      if (action.recipientUserId) {
        const member = await prisma.membership.findFirst({where:{schoolId:action.schoolId,userId:action.recipientUserId,isActive:true},select:{role:true}});
        const staffAlert = action.rule.trigger === "ADMISSION_INCOMPLETE" || action.rule.trigger === "LEAVE_REQUEST_PENDING";
        const authorized = staffAlert ? member && ["SUPER_ADMIN","SCHOOL_ADMIN","RECEPTIONIST"].includes(member.role) :
          member?.role === "PARENT" && !!action.studentId && !!await prisma.parentStudentLink.findFirst({where:{schoolId:action.schoolId,parentUserId:action.recipientUserId,studentId:action.studentId,active:true},select:{id:true}});
        if (!authorized) {
          await prisma.automationAction.update({where:{id:action.id},data:{status:"SKIPPED",error:"Recipient access is no longer valid."}});
          continue;
        }
      }
      if (action.channel === "EMAIL") {
        if (!action.recipient?.email) throw new Error("Recipient has no email address.");
        const preferences = action.recipientUserId ? await prisma.notificationPreference.findUnique({ where: { schoolId_userId: { schoolId: action.schoolId, userId: action.recipientUserId } } }) : null;
        if (preferences && !preferences[preferenceField(action.rule.trigger)]) {
          await prisma.automationAction.update({ where: { id: action.id }, data: { status: "SKIPPED", error: "Recipient disabled this notification category." } });
          continue;
        }
        // Email uses existing provider configuration. Do not use stored contact
        // addresses for schools operating outside standard privacy mode.
        const privacy = await prisma.schoolPrivacyPolicy.findUnique({where:{schoolId:action.schoolId},select:{mode:true}});
        if (privacy && privacy.mode !== "STANDARD") {
          await prisma.automationAction.update({where:{id:action.id},data:{status:"SKIPPED",error:"Email delivery requires the school's approved privacy workflow."}});
          continue;
        }
        // Provider idempotency is time-limited. Never blindly retry old email attempts.
        if (action.attempts > 0 && now.getTime()-action.createdAt.getTime() >= 23*3600000) {
          await prisma.automationAction.update({where:{id:action.id},data:{status:"SKIPPED",error:"Previous email attempt requires manual review."}});
          continue;
        }
        await sendEmail(action.recipient.email, title, body, action.dedupeKey);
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
  const now = new Date();
  const rules = await prisma.automationRule.findMany({ where: { enabled: true,school:{automationPaused:false},scheduleHour:{lte:automationHour(now)}, OR:[{lastEvaluatedAt:null},{lastEvaluatedAt:{lt:new Date(automationDayKey(now)+"T00:00:00+05:30")}}] }, orderBy:[{lastEvaluatedAt:{sort:"asc",nulls:"first"}},{id:"asc"}], take: 100 });
  let evaluated = 0;
  for (const rule of rules) {
    if (!automationDue(rule.lastEvaluatedAt,rule.scheduleHour,now)) continue;
    await evaluateAutomationRule(rule.id);
    evaluated += 1;
  }
  return { selected: rules.length, evaluated };
}
