import { auth } from "@clerk/nextjs/server";

import { normalizeIndianMobile } from "@/features/auth/otp";
import { resolveAudience } from "@/features/audiences/resolve";
import type { AudienceType } from "@/features/audiences/types";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  attendanceCorrectionWhatsappTemplateParameters,
  isAutomatedWhatsappSourceAllowed,
  staffAttendanceWhatsappTemplateParameters,
  supportAssignmentWhatsappTemplateParameters,
} from "./policy";

type CreateCampaignInput = {
  schoolId: string;
  createdBy: string;
  title: string;
  message: string;
  targetType: AudienceType;
  targetId: string;
  scheduledAt: Date;
  templateName: string;
  automatic?: boolean;
  automationKey?: string;
  sourceType?: string;
  sourceId?: string;
  studentIds?: string[];
  targetLabel?: string;
};

type WhatsappStudent = {
  id: string;
  fullName: string | null;
  admissionNo: string;
  phone: string | null;
  fatherPhone: string | null;
  motherPhone: string | null;
  guardianPhone: string | null;
};

async function resolveCreatorFullName(fallback: string) {
  // Scheduled automation has no signed-in Clerk user. Its creator is already
  // known, so avoid calling auth() outside an interactive request context.
  if (fallback === "SYSTEM") return fallback;

  try {
    const { userId } = await auth();
    if (!userId) return fallback;

    const user = await prisma.user.findUnique({
      where: { clerkUserId: userId },
      select: { firstName: true, lastName: true },
    });

    const fullName = [user?.firstName, user?.lastName]
      .filter((value): value is string => Boolean(value?.trim()))
      .map((value) => value.trim())
      .join(" ");

    return fullName || fallback;
  } catch {
    return fallback;
  }
}

function preferredPhone(student: {
  fatherPhone: string | null;
  motherPhone: string | null;
  guardianPhone: string | null;
  phone: string | null;
}) {
  for (const value of [
    student.fatherPhone,
    student.motherPhone,
    student.guardianPhone,
    student.phone,
  ]) {
    if (!value) continue;
    const phone = normalizeIndianMobile(value);
    if (phone) return phone;
  }
  return null;
}

function buildRecipients(students: WhatsappStudent[]) {
  const recipients = new Map<
    string,
    { studentId: string; recipientName: string; phone: string }
  >();
  for (const student of students) {
    const phone = preferredPhone(student);
    if (!phone || recipients.has(phone)) continue;
    recipients.set(phone, {
      studentId: student.id,
      recipientName: student.fullName || `Student ${student.admissionNo}`,
      phone,
    });
  }
  return recipients;
}

export async function getWhatsappEligibleRecipientCount(
  schoolId: string,
  targetType: AudienceType,
  targetId: string,
) {
  const enrollmentWhere = {
    schoolId,
    active: true,
    ...(targetType === "SYLLABUS"
      ? { class: { branch: { syllabusId: targetId } } }
      : {}),
    ...(targetType === "BRANCH" ? { class: { branchId: targetId } } : {}),
    ...(targetType === "CLASS" ? { classId: targetId } : {}),
    ...(targetType === "SECTION" ? { sectionId: targetId } : {}),
  };

  const students = await prisma.student.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      whatsappOptIn: true,
      ...(targetType === "STUDENT"
        ? { id: targetId }
        : targetType === "SCHOOL"
          ? {}
          : { enrollments: { some: enrollmentWhere } }),
    },
    select: {
      id: true,
      fullName: true,
      admissionNo: true,
      phone: true,
      fatherPhone: true,
      motherPhone: true,
      guardianPhone: true,
    },
  });

  const recipients = buildRecipients(students);
  return {
    optedInStudents: students.length,
    eligibleRecipients: recipients.size,
  };
}

async function plaintextWhatsappAllowed(schoolId: string) {
  const policy = await prisma.schoolPrivacyPolicy.findUnique({where:{schoolId},select:{mode:true}});
  return !policy || policy.mode === "STANDARD";
}

async function requirePlaintextWhatsapp(schoolId: string) {
  if (!await plaintextWhatsappAllowed(schoolId)) throw new Error("WhatsApp delivery is unavailable in this school's contact privacy mode.");
}

export async function createWhatsappCampaign(input: CreateCampaignInput) {
  await requirePlaintextWhatsapp(input.schoolId);
  if (input.automationKey) {
    const existing = await prisma.whatsappCampaign.findFirst({
      where: { schoolId: input.schoolId, automationKey: input.automationKey },
      select: { id: true, recipientCount: true },
    });
    if (existing) return existing;
  }

  const audience = input.studentIds
    ? {
        targetId: input.targetId || null,
        targetLabel: input.targetLabel || "Automatic alert",
      }
    : await resolveAudience(input.schoolId, input.targetType, input.targetId);

  const enrollmentWhere = {
    schoolId: input.schoolId,
    active: true,
    ...(input.targetType === "SYLLABUS"
      ? { class: { branch: { syllabusId: audience.targetId! } } }
      : {}),
    ...(input.targetType === "BRANCH"
      ? { class: { branchId: audience.targetId! } }
      : {}),
    ...(input.targetType === "CLASS" ? { classId: audience.targetId! } : {}),
    ...(input.targetType === "SECTION"
      ? { sectionId: audience.targetId! }
      : {}),
  };

  const students = await prisma.student.findMany({
    where: {
      schoolId: input.schoolId,
      status: "ACTIVE",
      whatsappOptIn: true,
      ...(input.studentIds
        ? { id: { in: input.studentIds } }
        : input.targetType === "STUDENT"
          ? { id: audience.targetId! }
          : { enrollments: { some: enrollmentWhere } }),
    },
    select: {
      id: true,
      fullName: true,
      admissionNo: true,
      phone: true,
      fatherPhone: true,
      motherPhone: true,
      guardianPhone: true,
    },
  });

  const recipients = buildRecipients(students);
  if (recipients.size === 0) {
    throw new Error(
      "No WhatsApp-opted-in students with valid mobile numbers were found for this audience.",
    );
  }

  const createdBy = await resolveCreatorFullName(input.createdBy);

  return prisma
    .$transaction(async (tx) => {
      const campaign = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          createdBy,
          title: input.title,
          message: input.message,
          templateName: input.templateName,
          targetType: input.targetType,
          targetId: audience.targetId,
          targetLabel: audience.targetLabel,
          scheduledAt: input.scheduledAt,
          recipientCount: recipients.size,
          automatic: input.automatic ?? false,
          automationKey: input.automationKey,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
        select: { id: true },
      });

      await tx.whatsappRecipient.createMany({
        data: [...recipients.values()].map((recipient) => ({
          ...recipient,
          schoolId: input.schoolId,
          campaignId: campaign.id,
        })),
      });

      return { ...campaign, recipientCount: recipients.size };
    })
    .catch(async (error) => {
      if (
        input.automationKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return prisma.whatsappCampaign.findFirstOrThrow({
          where: {
            schoolId: input.schoolId,
            automationKey: input.automationKey,
          },
          select: { id: true, recipientCount: true },
        });
      }
      throw error;
    });
}

type AutomatedAlertInput = {
  schoolId: string;
  automationKey: string;
  sourceType:
    | "ATTENDANCE"
    | "ATTENDANCE_CORRECTION"
    | "RESULT"
    | "FEE_DUE"
    | "PROMOTION"
    | "BIRTHDAY"
    | "STAFF_ATTENDANCE";
  sourceId: string;
  title: string;
  message: string;
  studentIds: string[];
  targetLabel: string;
};

function automatedTemplateName(sourceType: AutomatedAlertInput["sourceType"]) {
  const templates: Record<
    AutomatedAlertInput["sourceType"],
    string | undefined
  > = {
    ATTENDANCE: process.env.META_WA_ATTENDANCE_TEMPLATE,
    ATTENDANCE_CORRECTION:
      process.env.META_WA_ATTENDANCE_CORRECTION_TEMPLATE ||
      "school_attendance_correction",
    RESULT: process.env.META_WA_RESULT_TEMPLATE,
    FEE_DUE: process.env.META_WA_FEE_REMINDER_TEMPLATE,
    PROMOTION: process.env.META_WA_PROMOTION_TEMPLATE,
    BIRTHDAY: process.env.META_WA_BIRTHDAY_TEMPLATE,
    STAFF_ATTENDANCE: process.env.META_WA_STAFF_ATTENDANCE_TEMPLATE,
  };
  return templates[sourceType];
}

/**
 * Queue an absence message for one staff member. Teachers are not students,
 * so this intentionally uses the direct-recipient campaign path and does not
 * infer student WhatsApp consent. Delivery only occurs when the school has
 * enabled WhatsApp automation and configured the staff-attendance template.
 */
export async function queueStaffAttendanceWhatsappAlert(input: {
  schoolId: string;
  teacherId: string;
  teacherName: string;
  phone: string | null;
  attendanceDate: Date;
}) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (process.env.META_WA_AUTOMATION_ENABLED !== "true" || !input.phone) return null;
  const phone = normalizeIndianMobile(input.phone);
  const templateName = process.env.META_WA_STAFF_ATTENDANCE_TEMPLATE;
  if (!phone || !templateName) return null;

  const dateKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(input.attendanceDate);
  const automationKey = `staff-attendance:${input.teacherId}:${dateKey}`;
  const existing = await prisma.whatsappCampaign.findFirst({
    where: { schoolId: input.schoolId, automationKey },
    select: { id: true, recipientCount: true },
  });
  if (existing) return existing;

  const message = `Hello ${input.teacherName}, your attendance for ${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(input.attendanceDate)} was marked absent. Please contact the school office if this needs correction.`;

  try {
    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          title: "Staff attendance alert",
          message,
          templateName,
          targetType: "TEACHER",
          targetId: input.teacherId,
          targetLabel: input.teacherName,
          status: "QUEUED",
          recipientCount: 1,
          createdBy: "SYSTEM",
          scheduledAt: new Date(),
          automatic: true,
          automationKey,
          sourceType: "STAFF_ATTENDANCE",
          sourceId: `${input.teacherId}:${dateKey}`,
        },
        select: { id: true, recipientCount: true },
      });
      await tx.whatsappRecipient.create({
        data: {
          schoolId: input.schoolId,
          campaignId: created.id,
          recipientName: input.teacherName,
          phone,
        },
      });
      return created;
    });
    await processWhatsappCampaignBatch(input.schoolId, campaign.id, 1);
    return campaign;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return prisma.whatsappCampaign.findFirst({
        where: { schoolId: input.schoolId, automationKey },
        select: { id: true, recipientCount: true },
      });
    }
    console.error("[staff-attendance-whatsapp] Unable to queue alert", {
      teacherId: input.teacherId,
      attendanceDate: dateKey,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function queueStaffAttendanceCorrectionWhatsappAlert(input: {
  schoolId: string;
  teacherId: string;
  teacherName: string;
  phone: string | null;
  attendanceDate: Date;
}) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (process.env.META_WA_AUTOMATION_ENABLED !== "true" || !input.phone) return null;
  const phone = normalizeIndianMobile(input.phone);
  const templateName =
    process.env.META_WA_ATTENDANCE_CORRECTION_TEMPLATE ||
    "school_attendance_correction";
  if (!phone || !templateName) return null;

  const dateKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(input.attendanceDate);
  const automationKey = `staff-attendance-correction:${input.teacherId}:${dateKey}:present`;
  const existing = await prisma.whatsappCampaign.findFirst({
    where: { schoolId: input.schoolId, automationKey },
    select: { id: true, recipientCount: true },
  });
  if (existing) return existing;

  const message = `Attendance for ${input.teacherName} on ${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(input.attendanceDate)} was corrected from absent to present.`;

  try {
    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          title: "Staff attendance correction",
          message,
          templateName,
          targetType: "TEACHER",
          targetId: input.teacherId,
          targetLabel: input.teacherName,
          status: "QUEUED",
          recipientCount: 1,
          createdBy: "SYSTEM",
          scheduledAt: new Date(),
          automatic: true,
          automationKey,
          sourceType: "ATTENDANCE_CORRECTION",
          sourceId: `${input.teacherId}:${dateKey}`,
        },
        select: { id: true, recipientCount: true },
      });
      await tx.whatsappRecipient.create({
        data: {
          schoolId: input.schoolId,
          campaignId: created.id,
          recipientName: input.teacherName,
          phone,
        },
      });
      return created;
    });
    await processWhatsappCampaignBatch(input.schoolId, campaign.id, 1);
    return campaign;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return prisma.whatsappCampaign.findFirst({
        where: { schoolId: input.schoolId, automationKey },
        select: { id: true, recipientCount: true },
      });
    }
    console.error("[staff-attendance-correction-whatsapp] Unable to queue alert", {
      teacherId: input.teacherId,
      attendanceDate: dateKey,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/** Send a newly assigned support ticket directly to the staff member. */
export async function queueSupportAssignmentWhatsappAlert(input: {
  schoolId: string;
  ticketId: string;
  ticketNo: string;
  subject: string;
  description: string;
  assigneeId: string;
  assigneeName: string;
  phone: string | null;
  eventKey: string;
}) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (process.env.META_WA_AUTOMATION_ENABLED !== "true" || !input.phone)
    return null;

  const phone = normalizeIndianMobile(input.phone);
  const templateName =
    process.env.META_WA_SUPPORT_ASSIGNMENT_TEMPLATE ||
    "school_support_assignment";
  if (!phone) return null;

  const automationKey = `support-assignment:${input.ticketId}:${input.assigneeId}:${input.eventKey}`;
  const existing = await prisma.whatsappCampaign.findUnique({
    where: {
      schoolId_automationKey: { schoolId: input.schoolId, automationKey },
    },
    select: { id: true, recipientCount: true },
  });
  if (existing) return existing;

  try {
    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          title: input.subject.trim().slice(0, 200),
          message: input.description.trim().slice(0, 500),
          templateName,
          targetType: "SUPPORT_TICKET",
          targetId: input.ticketId,
          targetLabel: input.assigneeName,
          status: "QUEUED",
          recipientCount: 1,
          createdBy: "SYSTEM",
          scheduledAt: new Date(),
          automatic: true,
          automationKey,
          sourceType: "SUPPORT_ASSIGNMENT",
          sourceId: input.ticketNo,
        },
        select: { id: true, recipientCount: true },
      });
      await tx.whatsappRecipient.create({
        data: {
          schoolId: input.schoolId,
          campaignId: created.id,
          recipientName: input.assigneeName,
          phone,
        },
      });
      return created;
    });
    await processWhatsappCampaignBatch(input.schoolId, campaign.id, 1);
    return campaign;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return prisma.whatsappCampaign.findUnique({
        where: {
          schoolId_automationKey: {
            schoolId: input.schoolId,
            automationKey,
          },
        },
        select: { id: true, recipientCount: true },
      });
    }
    console.error("[support-assignment-whatsapp] Unable to send assignment", {
      ticketId: input.ticketId,
      assigneeId: input.assigneeId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function queueAutomatedWhatsappAlert(input: AutomatedAlertInput) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (!isAutomatedWhatsappSourceAllowed(input.sourceType)) {
    return null;
  }
  if (
    process.env.META_WA_AUTOMATION_ENABLED !== "true" ||
    input.studentIds.length === 0
  )
    return null;

  const templateName = automatedTemplateName(input.sourceType);
  if (!templateName) {
    console.warn("[whatsapp-automation] Template is not configured", {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
    });
    return null;
  }

  try {
    return await createWhatsappCampaign({
      schoolId: input.schoolId,
      createdBy: "SYSTEM",
      title: input.title,
      message: input.message,
      targetType: "SCHOOL",
      targetId: "",
      targetLabel: input.targetLabel,
      studentIds: [...new Set(input.studentIds)],
      scheduledAt: new Date(),
      templateName,
      automatic: true,
      automationKey: input.automationKey,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
    });
  } catch (error) {
    console.error("[whatsapp-automation] Unable to queue alert", {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function queueAdmissionWhatsappUpdate(input: {
  schoolId: string;
  applicationId: string;
  applicationNo: string;
  studentName: string;
  phone: string | null;
  status: string;
  schoolName: string;
}) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (process.env.META_WA_AUTOMATION_ENABLED !== "true" || !input.phone)
    return null;

  const phone = normalizeIndianMobile(input.phone);
  const templateName =
    process.env.META_WA_ADMISSION_TEMPLATE;
  if (!phone || !templateName) return null;

  const statusLabel = input.status.replaceAll("_", " ").toLowerCase();
  const title =
    input.status === "SUBMITTED"
      ? "Admission application received"
      : "Admission application updated";
  const message =
    input.status === "SUBMITTED"
      ? `${input.schoolName} received ${input.studentName}'s application ${input.applicationNo}. Keep this number to track the application.`
      : `${input.studentName}'s application ${input.applicationNo} is now ${statusLabel}. Contact ${input.schoolName} if you need clarification.`;
  const automationKey = `admission:${input.applicationId}:${input.status}`;

  try {
    const existing = await prisma.whatsappCampaign.findFirst({
      where: { schoolId: input.schoolId, automationKey },
      select: { id: true },
    });
    if (existing) return existing;

    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          title,
          message,
          templateName,
          targetType: "ADMISSION",
          targetId: input.applicationId,
          targetLabel: `${input.studentName} (${input.applicationNo})`,
          status: "QUEUED",
          recipientCount: 1,
          createdBy: "SYSTEM",
          scheduledAt: new Date(),
          automatic: true,
          automationKey,
          sourceType: "ADMISSION",
          sourceId: input.applicationId,
        },
        select: { id: true },
      });

      await tx.whatsappRecipient.create({
        data: {
          schoolId: input.schoolId,
          campaignId: created.id,
          recipientName: input.studentName,
          phone,
        },
      });
      return created;
    });

    await processWhatsappCampaignBatch(input.schoolId, campaign.id, 1);
    return campaign;
  } catch (error) {
    console.error("[admission-whatsapp] Unable to send update", {
      applicationId: input.applicationId,
      status: input.status,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function queueParentQueryWhatsappUpdate(input: {
  schoolId: string;
  ticketId: string;
  ticketNo: string;
  phone: string | null;
  parentName: string | null;
  status: string;
  eventKey: string;
  title?: string;
  message?: string;
}) {
  if (!await plaintextWhatsappAllowed(input.schoolId)) return null;
  if (process.env.META_WA_AUTOMATION_ENABLED !== "true" || !input.phone)
    return null;

  const phone = normalizeIndianMobile(input.phone);
  const templateName = process.env.META_WA_PARENT_QUERY_TEMPLATE;
  if (!phone) return null;
  if (!templateName) {
    console.warn(
      "[parent-query-whatsapp] META_WA_PARENT_QUERY_TEMPLATE is not configured",
    );
    return null;
  }

  const statusText: Record<string, string> = {
    OPEN: "Received by the school",
    ASSIGNED: "Assigned to the school team",
    IN_PROGRESS: "In progress",
    WAITING: "Waiting for follow-up from the school",
    RESOLVED: "Resolved",
    CLOSED: "Closed",
    REOPENED: "Reopened for further review",
  };
  const title = input.title ?? (input.status === "OPEN"
      ? "Parent query received"
      : `Parent query ${input.status.toLowerCase().replaceAll("_", " ")}`);
  const message = input.message ?? statusText[input.status] ?? input.status.replaceAll("_", " ");
  const automationKey = `parent-query-v2:${input.ticketId}:${input.eventKey}`;

  try {
    const existing = await prisma.whatsappCampaign.findUnique({
      where: {
        schoolId_automationKey: { schoolId: input.schoolId, automationKey },
      },
      select: { id: true },
    });
    if (existing) return existing;

    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.whatsappCampaign.create({
        data: {
          schoolId: input.schoolId,
          title,
          message,
          templateName,
          targetType: "PARENT_QUERY",
          targetId: input.ticketId,
          targetLabel: input.ticketNo,
          status: "QUEUED",
          recipientCount: 1,
          createdBy: "SYSTEM",
          scheduledAt: new Date(),
          automatic: true,
          automationKey,
          sourceType: "PARENT_QUERY",
          sourceId: input.ticketId,
        },
        select: { id: true },
      });
      await tx.whatsappRecipient.create({
        data: {
          schoolId: input.schoolId,
          campaignId: created.id,
          recipientName: input.parentName || "Parent",
          phone,
        },
      });
      return created;
    });

    await processWhatsappCampaignBatch(input.schoolId, campaign.id, 1);
    return campaign;
  } catch (error) {
    console.error("[parent-query-whatsapp] Unable to send update", {
      ticketId: input.ticketId,
      status: input.status,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function queueParentQueryWhatsappReply(input: {
  schoolId: string;
  ticketId: string;
  ticketNo: string;
  phone: string | null;
  parentName: string | null;
  reply: string;
  messageId: string;
}) {
  return queueParentQueryWhatsappUpdate({
    schoolId: input.schoolId,
    ticketId: input.ticketId,
    ticketNo: input.ticketNo,
    phone: input.phone,
    parentName: input.parentName,
    status: "REPLY",
    eventKey: `reply:${input.messageId}`,
    title: "School reply to parent query",
    message: input.reply.trim().slice(0, 500),
  });
}

function templateParameterText(value: string) {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function sendTemplate(
  phone: string,
  templateName: string,
  parameters: string[],
) {
  const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
  const accessToken = process.env.META_WA_TOKEN;
  if (!phoneNumberId || !accessToken)
    throw new Error("WhatsApp Cloud API is not configured.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const apiVersion = process.env.META_WA_API_VERSION || "v22.0";
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: `91${phone}`,
          type: "template",
          template: {
            name: templateName,
            language: {
              code: process.env.META_WA_ANNOUNCEMENT_LANGUAGE || "en",
            },
            components: [
              {
                type: "body",
                parameters: parameters.map((value) => ({
                  type: "text",
                  text: templateParameterText(value),
                })),
              },
            ],
          },
        }),
      },
    );

    const data = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; error_data?: { details?: string } };
    };
    if (!response.ok) {
      throw new Error("WhatsApp rejected the message.");
    }
    return data.messages?.[0]?.id || null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function processWhatsappCampaignBatch(
  schoolId: string,
  campaignId: string,
  batchSize = 20,
) {
  await requirePlaintextWhatsapp(schoolId);
  const campaign = await prisma.whatsappCampaign.findFirst({
    where: {
      id: campaignId,
      schoolId,
      status: { notIn: ["CANCELLED", "COMPLETED"] },
      scheduledAt: { lte: new Date() },
    },
    select: {
      id: true,
      title: true,
      message: true,
      templateName: true,
      sourceType: true,
      sourceId: true,
      automationKey: true,
      targetLabel: true,
      school: { select: { name: true } },
    },
  });
  if (!campaign)
    throw new Error("This campaign is unavailable or not ready to send.");

  const staleBefore = new Date(Date.now() - 15 * 60 * 1000);
  await prisma.whatsappRecipient.updateMany({
    where: {
      campaignId,
      schoolId,
      status: "SENDING",
      lastAttemptAt: { lt: staleBefore },
    },
    data: {
      status: "FAILED",
      errorMessage: "Recovered after an interrupted delivery worker.",
    },
  });

  const recipients = await prisma.whatsappRecipient.findMany({
    where: {
      campaignId,
      schoolId,
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: 3 },
    },
    orderBy: { createdAt: "asc" },
    take: batchSize,
    select: { id: true, phone: true },
  });
  if (recipients.length === 0) {
    const [sentCount, deliveredCount, readCount, failedCount, unfinishedCount] =
      await Promise.all([
        prisma.whatsappRecipient.count({ where: { campaignId, status: { in: ["SENT", "DELIVERED", "READ"] } } }),
        prisma.whatsappRecipient.count({ where: { campaignId, status: { in: ["DELIVERED", "READ"] } } }),
        prisma.whatsappRecipient.count({ where: { campaignId, status: "READ" } }),
        prisma.whatsappRecipient.count({ where: { campaignId, status: "FAILED" } }),
        prisma.whatsappRecipient.count({ where: { campaignId, status: { in: ["QUEUED", "SENDING"] } } }),
      ]);
    const status = unfinishedCount > 0
      ? "SENDING"
      : failedCount === 0
        ? "COMPLETED"
        : sentCount === 0
          ? "FAILED"
          : "PARTIAL";
    await prisma.whatsappCampaign.update({
      where: { id: campaignId },
      data: {
        sentCount,
        deliveredCount,
        readCount,
        failedCount,
        status,
        completedAt: unfinishedCount === 0 ? new Date() : null,
      },
    });
    return { processed: 0, sentCount, failedCount, remaining: unfinishedCount };
  }

  const claimedAt = new Date();
  const [, claimed] = await prisma.$transaction([
    prisma.whatsappCampaign.update({
      where: { id: campaign.id },
      data: { status: "SENDING" },
    }),
    prisma.whatsappRecipient.updateMany({
      where: {
        id: { in: recipients.map((recipient) => recipient.id) },
        status: { in: ["QUEUED", "FAILED"] },
        attempts: { lt: 3 },
      },
      data: {
        status: "SENDING",
        lastAttemptAt: claimedAt,
        attempts: { increment: 1 },
      },
    }),
  ]);

  const claimedRecipients = claimed.count === recipients.length
    ? recipients
    : await prisma.whatsappRecipient.findMany({
        where: {
          id: { in: recipients.map((recipient) => recipient.id) },
          status: "SENDING",
          lastAttemptAt: claimedAt,
        },
        select: { id: true, phone: true },
      });
  if (claimedRecipients.length === 0) {
    return { processed: 0, sentCount: 0, failedCount: 0, remaining: recipients.length };
  }

  const groups = Array.from(
    { length: Math.ceil(claimedRecipients.length / 5) },
    (_, index) => claimedRecipients.slice(index * 5, index * 5 + 5),
  );

  for (const group of groups) {
    await Promise.all(
      group.map(async (recipient) => {
        try {
          const parameters = campaign.sourceType === "PARENT_QUERY"
            ? [
                campaign.school.name,
                campaign.targetLabel ?? "Parent Query",
                campaign.message,
              ]
            : campaign.sourceType === "STAFF_ATTENDANCE"
              ? staffAttendanceWhatsappTemplateParameters({
                  teacherName: campaign.targetLabel ?? "Staff member",
                  attendanceDate: campaign.sourceId?.split(":").at(-1) ?? "",
                  schoolName: campaign.school.name,
                })
              : campaign.sourceType === "ATTENDANCE_CORRECTION"
                ? attendanceCorrectionWhatsappTemplateParameters({
                    personName: campaign.targetLabel ?? "Student or staff member",
                    attendanceDate: campaign.sourceId?.split(":").at(-1) ?? "",
                    schoolName: campaign.school.name,
                  })
              : campaign.sourceType === "SUPPORT_ASSIGNMENT"
                ? supportAssignmentWhatsappTemplateParameters({
                    staffName: campaign.targetLabel ?? "Staff member",
                    ticketNo: campaign.sourceId ?? "Support task",
                    subject: campaign.title,
                    description: campaign.message,
                    schoolName: campaign.school.name,
                  })
              : [campaign.title, campaign.message];

          await requirePlaintextWhatsapp(schoolId);
          const providerMessageId = await sendTemplate(
            recipient.phone,
            campaign.templateName,
            parameters,
          );
          await prisma.whatsappRecipient.update({
            where: { id: recipient.id },
            data: {
              status: "SENT",
              providerMessageId,
              sentAt: new Date(),
              deliveredAt: null,
              readAt: null,
              failedAt: null,
              providerStatusAt: null,
              errorMessage: null,
            },
          });
        } catch {
          await prisma.whatsappRecipient.update({
            where: { id: recipient.id },
            data: {
              status: "FAILED",
              failedAt: new Date(),
              errorMessage: "Delivery failed; check provider status and configuration.",
            },
          });
        }
      }),
    );
  }

  const [sentCount, deliveredCount, readCount, failedCount, retryableCount] =
    await Promise.all([
      prisma.whatsappRecipient.count({
        where: { campaignId, status: { in: ["SENT", "DELIVERED", "READ"] } },
      }),
      prisma.whatsappRecipient.count({
        where: { campaignId, status: { in: ["DELIVERED", "READ"] } },
      }),
      prisma.whatsappRecipient.count({ where: { campaignId, status: "READ" } }),
      prisma.whatsappRecipient.count({
        where: { campaignId, status: "FAILED" },
      }),
      prisma.whatsappRecipient.count({
        where: {
          campaignId,
          status: { in: ["QUEUED", "FAILED"] },
          attempts: { lt: 3 },
        },
      }),
    ]);

  const status =
    retryableCount > 0
      ? "QUEUED"
      : failedCount === 0
        ? "COMPLETED"
        : sentCount === 0
          ? "FAILED"
          : "PARTIAL";

  await prisma.whatsappCampaign.update({
    where: { id: campaignId },
    data: {
      sentCount,
      deliveredCount,
      readCount,
      failedCount,
      status,
      completedAt: retryableCount === 0 ? new Date() : null,
    },
  });

  return {
    processed: claimedRecipients.length,
    sentCount,
    failedCount,
    remaining: retryableCount,
  };
}
