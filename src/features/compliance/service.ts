import type {
  ApaarWorkflowStatus,
  AttendanceComplianceCaseStatus,
  AttendanceNoticeChannel,
  Prisma,
} from "@/generated/prisma/client";

import { attendanceService } from "@/features/attendance/services/attendance.service";
import { getAnalyticsSettings } from "@/features/reports/analytics-settings";
import { queueAutomatedWhatsappAlert } from "@/features/whatsapp/service";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhones } from "@/features/contact-access/preview";

import {
  READINESS_ISSUE_LABELS,
  apaarReadinessStage,
  apaarSubmissionReady,
  csvCell,
  studentReadiness,
} from "./readiness";

const studentSelect = {
  id: true,
  admissionNo: true,
  fullName: true,
  dob: true,
  gender: true,
  apaarId: true,
  penNo: true,
  fatherName: true,
  fatherPhone: true,
  fatherEmail: true,
  motherName: true,
  motherPhone: true,
  motherEmail: true,
  guardianName: true,
  guardianPhone: true,
  email: true,
  address: true,
  city: true,
  state: true,
  pincode: true,
  joinedDate: true,
  nationality: true,
} satisfies Prisma.StudentSelect;

function profileValue(profile: Prisma.JsonValue | null | undefined, key: string) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return "";
  const value = (profile as Record<string, unknown>)[key];
  return typeof value === "string" ? value.trim() : "";
}

function maskEmail(value?: string | null) {
  if (!value) return null;
  const [name, domain] = value.split("@");
  if (!domain) return "Email recorded";
  return `${name.slice(0, 2)}***@${domain}`;
}

function maskPhone(value?: string | null) {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 4 ? `******${digits.slice(-4)}` : "Phone recorded";
}

function contactForChannel(
  channel: AttendanceNoticeChannel,
  student: {
    fatherEmail: string | null;
    motherEmail: string | null;
    email: string | null;
    fatherPhone: string | null;
    motherPhone: string | null;
    guardianPhone: string | null;
    address: string | null;
    city: string | null;
    pincode: string | null;
  },
) {
  if (channel === "EMAIL") {
    return maskEmail(student.fatherEmail || student.motherEmail || student.email);
  }
  if (channel === "WHATSAPP") {
    return maskPhone(
      student.fatherPhone || student.motherPhone || student.guardianPhone,
    );
  }
  if (channel === "REGISTERED_POST") {
    return student.address
      ? [student.city, student.pincode].filter(Boolean).join(" · ") || "Address recorded"
      : null;
  }
  return channel === "IN_PERSON" ? "In-person meeting" : "Other evidence";
}

function rawContactForChannel(
  channel: AttendanceNoticeChannel,
  student: {
    fatherEmail: string | null;
    motherEmail: string | null;
    email: string | null;
    fatherPhone: string | null;
    motherPhone: string | null;
    guardianPhone: string | null;
  },
) {
  if (channel === "EMAIL") {
    return student.fatherEmail || student.motherEmail || student.email;
  }
  if (channel === "WHATSAPP") {
    return student.fatherPhone || student.motherPhone || student.guardianPhone;
  }
  return null;
}

async function sendComplianceEmail(input: {
  to: string;
  studentName: string;
  attendancePercentage: number;
  threshold: number;
  schoolName: string;
}) {
  if (!process.env.RESEND_API_KEY || !process.env.AUTH_EMAIL_FROM) {
    throw new Error("Resend email delivery is not configured.");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM,
      to: [input.to],
      subject: `Attendance warning for ${input.studentName}`,
      text: `${input.schoolName} attendance notice\n\n${input.studentName}'s attendance is ${input.attendancePercentage}%, below the school threshold of ${input.threshold}%. Please contact the school office to review the attendance record and agree on the required follow-up.`,
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as { id?: string };
  if (!response.ok) throw new Error(`Resend rejected the message (${response.status}).`);
  return payload.id || null;
}

async function complianceScope(schoolId: string) {
  const [academicYear, administration, analyticsSettings] = await Promise.all([
    prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true },
    }),
    prisma.schoolAdministrationProfile.findUnique({
      where: { schoolId },
      select: { profile: true, school: { select: { name: true } } },
    }),
    getAnalyticsSettings(schoolId),
  ]);

  return {
    academicYear,
    today: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    schoolName: administration?.school.name || "School",
    udiseCode: profileValue(administration?.profile, "udiseCode"),
    threshold: analyticsSettings.lowAttendanceThreshold,
  };
}

export async function getComplianceOverview(schoolId: string, protectContacts = false) {
  const contactPrivacyPreview = protectContacts || await contactPrivacyEnforced(schoolId);
  const scope = await complianceScope(schoolId);
  if (!scope.academicYear) {
    return {
      scope: { academicYear: null, udiseCode: scope.udiseCode, threshold: scope.threshold, today: scope.today },
      summary: {
        students: 0,
        readinessScore: 0,
        udiseReady: 0,
        apaarReady: 0,
        apaarSubmitted: 0,
        apaarActionable: 0,
        penReady: 0,
        lowAttendance: 0,
        openCases: 0,
      },
      contactPrivacyPreview,
      identityRows: [],
      attendanceRows: [],
      deadlines: [],
    };
  }

  const [enrollments, attendanceReport, cases, consents, apaarWorkflows, deadlines] = await Promise.all([
    prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId: scope.academicYear.id,
        active: true,
        student: { status: "ACTIVE" },
      },
      select: {
        id: true,
        rollNo: true,
        studentId: true,
        student: { select: studentSelect },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: [
        { class: { displayOrder: "asc" } },
        { section: { displayOrder: "asc" } },
        { rollNo: "asc" },
      ],
    }),
    attendanceService.lowAttendanceReport(
      schoolId,
      scope.academicYear.id,
      undefined,
      undefined,
      undefined,
      undefined,
      scope.threshold,
    ),
    prisma.attendanceComplianceCase.findMany({
      where: { schoolId, academicYearId: scope.academicYear.id },
      select: {
        id: true,
        enrollmentId: true,
        status: true,
        threshold: true,
        attendancePercentage: true,
        markedSessions: true,
        updatedAt: true,
        notices: {
          orderBy: { sentAt: "desc" },
          take: 1,
          select: {
            id: true,
            channel: true,
            recipientMasked: true,
            evidenceReference: true,
            sentAt: true,
            acknowledgedAt: true,
            deliveryStatus: true,
            providerReference: true,
            deliveryError: true,
          },
        },
      },
    }),
    prisma.studentComplianceConsent.findMany({
      where: { schoolId, academicYearId: scope.academicYear.id, kind: "APAAR" },
      select: {
        id: true,
        studentId: true,
        status: true,
        evidenceReference: true,
        notes: true,
        receivedAt: true,
        updatedAt: true,
      },
    }),
    prisma.studentApaarWorkflow.findMany({
      where: { schoolId },
      select: {
        id: true,
        studentId: true,
        status: true,
        submissionReference: true,
        rejectionReason: true,
        submittedAt: true,
        generatedAt: true,
        updatedAt: true,
      },
    }),
    prisma.complianceDeadline.findMany({
      where: { schoolId, academicYearId: scope.academicYear.id },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      select: {
        id: true,
        title: true,
        category: true,
        dueDate: true,
        status: true,
        notes: true,
        completedAt: true,
      },
      take: 100,
    }),
  ]);

  const caseByEnrollment = new Map(cases.map((item) => [item.enrollmentId, item]));
  const enrollmentByStudent = new Map(
    enrollments.map((item) => [item.studentId, item]),
  );
  const consentByStudent = new Map(consents.map((item) => [item.studentId, item]));
  const apaarWorkflowByStudent = new Map(apaarWorkflows.map((item) => [item.studentId, item]));
  const identityRows = enrollments.map((enrollment) => {
    const readiness = studentReadiness(enrollment.student);
    const apaarConsent = consentByStudent.get(enrollment.studentId) ?? null;
    const apaarWorkflow = apaarWorkflowByStudent.get(enrollment.studentId) ?? null;
    const apaarStage = apaarReadinessStage({
      fullName: enrollment.student.fullName,
      penNo: enrollment.student.penNo,
      apaarId: enrollment.student.apaarId,
      consentStatus: apaarConsent?.status,
      workflowStatus: apaarWorkflow?.status,
    });
    return {
      enrollmentId: enrollment.id,
      studentId: enrollment.studentId,
      admissionNo: enrollment.student.admissionNo,
      fullName: enrollment.student.fullName || "Unnamed student",
      className: enrollment.class.name,
      sectionName: enrollment.section.name,
      rollNo: enrollment.rollNo,
      score: readiness.score,
      coreReady: readiness.coreReady && Boolean(scope.udiseCode),
      apaarReady: readiness.apaarReady,
      penReady: readiness.penReady,
      parentContactAvailable: readiness.parentContactAvailable,
      profile: contactPrivacyPreview ? redactContactPhones(enrollment.student) : enrollment.student,
      apaarConsent,
      apaarWorkflow,
      apaarStage,
      issues: readiness.issues.map((issue) => ({
        key: issue,
        label: READINESS_ISSUE_LABELS[issue],
      })),
    };
  });
  const attendanceRows = (attendanceReport.students ?? []).flatMap((student) => {
    const enrollment = enrollmentByStudent.get(student.studentId);
    if (!enrollment) return [];
    const complianceCase = caseByEnrollment.get(enrollment.id);
    return [{
      enrollmentId: enrollment.id,
      studentId: student.studentId,
      admissionNo: student.admissionNo,
      fullName: student.fullName || "Unnamed student",
      className: enrollment.class.name,
      sectionName: enrollment.section.name,
      attendancePercentage: student.attendancePercentage,
      markedSessions: student.total,
      absent: student.absent,
      parentContactAvailable: studentReadiness(enrollment.student).parentContactAvailable,
      complianceCase: complianceCase
        ? {
            ...complianceCase,
            notices: contactPrivacyPreview ? complianceCase.notices.map(notice => ({ ...notice, recipientMasked: notice.channel === "WHATSAPP" ? null : notice.recipientMasked, deliveryError: notice.deliveryError ? "Delivery failed." : null })) : complianceCase.notices,
            threshold: Number(complianceCase.threshold),
            attendancePercentage: Number(complianceCase.attendancePercentage),
          }
        : null,
    }];
  });
  const totalScore = identityRows.reduce((sum, row) => sum + row.score, 0);

  return {
    scope: {
      academicYear: scope.academicYear,
      udiseCode: scope.udiseCode,
      threshold: scope.threshold,
      today: scope.today,
    },
    summary: {
      students: identityRows.length,
      readinessScore: identityRows.length ? Math.round(totalScore / identityRows.length) : 0,
      udiseReady: identityRows.filter((row) => row.coreReady).length,
      apaarReady: identityRows.filter((row) => row.apaarReady).length,
      apaarSubmitted: identityRows.filter((row) => row.apaarStage === "SUBMITTED").length,
      apaarActionable: identityRows.filter((row) => row.apaarStage === "READY").length,
      penReady: identityRows.filter((row) => row.penReady).length,
      lowAttendance: attendanceRows.length,
      openCases: cases.filter((item) => item.status !== "RESOLVED").length,
    },
    contactPrivacyPreview,
    identityRows: identityRows
      .toSorted((left, right) => left.score - right.score || left.fullName.localeCompare(right.fullName))
      .slice(0, 250),
    attendanceRows,
    deadlines,
  };
}

export async function recordComplianceNotice(input: {
  actor: AuditActor;
  enrollmentId: string;
  channel: AttendanceNoticeChannel;
  deliver?: boolean;
  evidenceReference?: string;
  notes?: string;
}) {
  if (await contactPrivacyEnforced(input.actor.schoolId) && input.channel === "WHATSAPP") {
    throw new ApiError(403, "WhatsApp compliance notices are unavailable while contact privacy is enforced.");
  }
  const scope = await complianceScope(input.actor.schoolId);
  if (!scope.academicYear) throw new ApiError(409, "Activate an academic year first.");

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      id: input.enrollmentId,
      schoolId: input.actor.schoolId,
      academicYearId: scope.academicYear.id,
      active: true,
      student: { status: "ACTIVE" },
    },
    select: { id: true, studentId: true, student: { select: studentSelect } },
  });
  if (!enrollment) throw new ApiError(404, "Active student enrollment not found.");

  const report = await attendanceService.lowAttendanceReport(
    input.actor.schoolId,
    scope.academicYear.id,
    undefined,
    undefined,
    undefined,
    undefined,
    scope.threshold,
  );
  const attendance = report.students?.find(
    (student) => student.studentId === enrollment.studentId,
  );
  if (!attendance) throw new ApiError(409, "This student is not currently below the attendance threshold.");

  const recipientMasked = contactForChannel(input.channel, enrollment.student);
  if (!recipientMasked) {
    throw new ApiError(409, "Add a compatible parent contact or postal address before recording this notice.");
  }

  let deliveryStatus: "RECORDED" | "QUEUED" | "SENT" | "FAILED" = "RECORDED";
  let providerReference: string | null = null;
  let deliveryError: string | null = null;
  if (input.deliver && (input.channel === "EMAIL" || input.channel === "WHATSAPP")) {
    const rawContact = rawContactForChannel(input.channel, enrollment.student);
    if (!rawContact) {
      deliveryStatus = "FAILED";
      deliveryError = `No ${input.channel === "EMAIL" ? "parent email" : "parent mobile number"} is recorded.`;
    } else {
      try {
        if (input.channel === "EMAIL") {
          providerReference = await sendComplianceEmail({
            to: rawContact,
            studentName: enrollment.student.fullName || "Student",
            attendancePercentage: attendance.attendancePercentage,
            threshold: scope.threshold,
            schoolName: scope.schoolName,
          });
          deliveryStatus = "SENT";
        } else {
          const campaign = await queueAutomatedWhatsappAlert({
            schoolId: input.actor.schoolId,
            automationKey: `compliance-attendance:${scope.academicYear.id}:${enrollment.id}:${Date.now()}`,
            sourceType: "ATTENDANCE",
            sourceId: enrollment.id,
            title: "Attendance compliance warning",
            message: `${enrollment.student.fullName || "Student"}'s attendance is ${attendance.attendancePercentage}%, below the school threshold of ${scope.threshold}%. Please contact the school office.`,
            studentIds: [enrollment.studentId],
            targetLabel: enrollment.student.fullName || "Student",
          });
          if (!campaign) throw new Error("WhatsApp automation, consent, or the approved attendance template is unavailable.");
          providerReference = campaign.id;
          deliveryStatus = "QUEUED";
        }
      } catch (error) {
        deliveryStatus = "FAILED";
        deliveryError = error instanceof Error ? error.message.slice(0, 1000) : "Delivery failed.";
      }
    }
  }

  return prisma.$transaction(async (tx) => {
    const complianceCase = await tx.attendanceComplianceCase.upsert({
      where: { enrollmentId: enrollment.id },
      create: {
        schoolId: input.actor.schoolId,
        academicYearId: scope.academicYear!.id,
        enrollmentId: enrollment.id,
        threshold: scope.threshold,
        attendancePercentage: attendance.attendancePercentage,
        markedSessions: attendance.total,
        status: "NOTICE_SENT",
        notices: {
          create: {
            schoolId: input.actor.schoolId,
            channel: input.channel,
            recipientMasked,
            evidenceReference: input.evidenceReference || null,
            notes: input.notes || null,
            deliveryStatus,
            providerReference,
            deliveryError,
            createdByUserId: input.actor.userId,
          },
        },
      },
      update: {
        threshold: scope.threshold,
        attendancePercentage: attendance.attendancePercentage,
        markedSessions: attendance.total,
        status: "NOTICE_SENT",
        resolvedAt: null,
        notices: {
          create: {
            schoolId: input.actor.schoolId,
            channel: input.channel,
            recipientMasked,
            evidenceReference: input.evidenceReference || null,
            notes: input.notes || null,
            deliveryStatus,
            providerReference,
            deliveryError,
            createdByUserId: input.actor.userId,
          },
        },
      },
      select: { id: true },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "ATTENDANCE",
      action: "SEND",
      entityType: "ATTENDANCE_COMPLIANCE_NOTICE",
      entityId: complianceCase.id,
      summary: `${input.deliver ? "Processed" : "Recorded"} a ${input.channel.toLowerCase().replaceAll("_", " ")} attendance warning (${deliveryStatus.toLowerCase()}).`,
      metadata: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        threshold: scope.threshold,
        attendancePercentage: attendance.attendancePercentage,
        deliveryStatus,
        providerReference,
      },
    });
    const notice = await tx.attendanceComplianceNotice.findFirstOrThrow({
      where: { caseId: complianceCase.id },
      orderBy: { sentAt: "desc" },
      select: { id: true, deliveryStatus: true, providerReference: true, deliveryError: true },
    });
    return { ...complianceCase, notice };
  });
}

export async function updateComplianceCase(input: {
  actor: AuditActor;
  caseId: string;
  status: AttendanceComplianceCaseStatus;
}) {
  const existing = await prisma.attendanceComplianceCase.findFirst({
    where: { id: input.caseId, schoolId: input.actor.schoolId },
    select: { id: true },
  });
  if (!existing) throw new ApiError(404, "Compliance case not found.");

  return prisma.$transaction(async (tx) => {
    const updated = await tx.attendanceComplianceCase.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        resolvedAt: input.status === "RESOLVED" ? new Date() : null,
      },
      select: { id: true, status: true },
    });
    if (input.status === "ACKNOWLEDGED") {
      const notice = await tx.attendanceComplianceNotice.findFirst({
        where: { caseId: existing.id },
        orderBy: { sentAt: "desc" },
        select: { id: true },
      });
      if (notice) {
        await tx.attendanceComplianceNotice.update({
          where: { id: notice.id },
          data: { acknowledgedAt: new Date() },
        });
      }
    }
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "ATTENDANCE",
      action: "UPDATE",
      entityType: "ATTENDANCE_COMPLIANCE_CASE",
      entityId: existing.id,
      summary: `Changed attendance compliance case to ${input.status.toLowerCase()}.`,
    });
    return updated;
  });
}

export type ComplianceStudentProfileInput = {
  fullName?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  guardianName?: string | null;
  fatherPhone?: string | null;
  motherPhone?: string | null;
  guardianPhone?: string | null;
  fatherEmail?: string | null;
  motherEmail?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  joinedDate?: string | null;
  nationality?: string | null;
  apaarId?: string | null;
  penNo?: string | null;
};

export async function updateComplianceStudentProfile(input: {
  actor: AuditActor;
  studentId: string;
  profile: ComplianceStudentProfileInput;
}) {
  const contactPrivacyPreview = await contactPrivacyEnforced(input.actor.schoolId);
  const profile = { ...input.profile };
  if (contactPrivacyPreview) {
    for (const field of ["fatherPhone", "motherPhone", "guardianPhone"] as const) {
      if (profile[field]) throw new ApiError(403, "Phone edits are unavailable during the contact privacy preview.");
      // Older masked forms may submit null. Never erase a retained contact.
      delete profile[field];
    }
    if (!Object.keys(profile).length) throw new ApiError(400, "Submit a non-contact field to update.");
  }
  const existing = await prisma.student.findFirst({
    where: { id: input.studentId, schoolId: input.actor.schoolId, status: "ACTIVE" },
    select: { id: true, admissionNo: true, fullName: true },
  });
  if (!existing) throw new ApiError(404, "Active student not found.");

  const protectedFields = [
    "fatherPhone", "motherPhone", "guardianPhone", "fatherEmail", "motherEmail",
    "email", "address", "city", "state", "pincode",
  ] as const;
  if (protectedFields.some((field) => profile[field])) {
    const policy = await prisma.schoolPrivacyPolicy.findUnique({
      where: { schoolId: input.actor.schoolId },
      select: { mode: true },
    });
    if (policy && policy.mode !== "STANDARD") {
      throw new ApiError(400, policy.mode === "NO_COLLECTION"
        ? "Protected contact collection is disabled for this school."
        : "Encrypt protected contact information on an authorized vault device before submitting it.");
    }
  }

  const data: Prisma.StudentUpdateInput = {
    ...profile,
    joinedDate: profile.joinedDate
      ? new Date(`${profile.joinedDate}T00:00:00`)
      : profile.joinedDate === null ? null : undefined,
  };
  const updated = await prisma.$transaction(async (tx) => {
    const student = await tx.student.update({
      where: { id: existing.id, schoolId: input.actor.schoolId },
      data,
      select: studentSelect,
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "STUDENT_RECORDS",
      action: "UPDATE",
      entityType: "STUDENT_COMPLIANCE_PROFILE",
      entityId: existing.id,
      summary: `Updated compliance fields for ${student.fullName || existing.admissionNo}.`,
      metadata: { fields: Object.keys(profile) },
    });
    return student;
  });
  return { student: contactPrivacyPreview ? redactContactPhones(updated) : updated, readiness: studentReadiness(updated) };
}

export async function updateApaarConsent(input: {
  actor: AuditActor;
  studentId: string;
  status: "PENDING" | "RECEIVED" | "DECLINED" | "NOT_REQUIRED";
  evidenceReference?: string;
  notes?: string;
}) {
  const scope = await complianceScope(input.actor.schoolId);
  if (!scope.academicYear) throw new ApiError(409, "Activate an academic year first.");
  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      schoolId: input.actor.schoolId,
      academicYearId: scope.academicYear.id,
      studentId: input.studentId,
      active: true,
    },
    select: { student: { select: { id: true, fullName: true, admissionNo: true } } },
  });
  if (!enrollment) throw new ApiError(404, "Active student enrollment not found.");

  return prisma.$transaction(async (tx) => {
    const consent = await tx.studentComplianceConsent.upsert({
      where: {
        academicYearId_studentId_kind: {
          academicYearId: scope.academicYear!.id,
          studentId: input.studentId,
          kind: "APAAR",
        },
      },
      create: {
        schoolId: input.actor.schoolId,
        academicYearId: scope.academicYear!.id,
        studentId: input.studentId,
        kind: "APAAR",
        status: input.status,
        evidenceReference: input.evidenceReference || null,
        notes: input.notes || null,
        receivedAt: input.status === "RECEIVED" ? new Date() : null,
        updatedByUserId: input.actor.userId,
      },
      update: {
        status: input.status,
        evidenceReference: input.evidenceReference || null,
        notes: input.notes || null,
        receivedAt: input.status === "RECEIVED" ? new Date() : null,
        updatedByUserId: input.actor.userId,
      },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "STUDENT_RECORDS",
      action: "UPDATE",
      entityType: "APAAR_CONSENT",
      entityId: consent.id,
      summary: `Set APAAR consent for ${enrollment.student.fullName || enrollment.student.admissionNo} to ${input.status.toLowerCase().replaceAll("_", " ")}.`,
    });
    return consent;
  });
}

export async function updateApaarWorkflow(input: {
  actor: AuditActor;
  studentId: string;
  status: ApaarWorkflowStatus;
  submissionReference?: string;
  rejectionReason?: string;
  apaarId?: string;
}) {
  const scope = await complianceScope(input.actor.schoolId);
  if (!scope.academicYear) throw new ApiError(409, "Activate an academic year first.");

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      schoolId: input.actor.schoolId,
      academicYearId: scope.academicYear.id,
      studentId: input.studentId,
      active: true,
      student: { status: "ACTIVE" },
    },
    select: {
      student: {
        select: {
          id: true,
          fullName: true,
          admissionNo: true,
          penNo: true,
          apaarId: true,
        },
      },
    },
  });
  if (!enrollment) throw new ApiError(404, "Active student enrollment not found.");

  const consent = await prisma.studentComplianceConsent.findUnique({
    where: {
      academicYearId_studentId_kind: {
        academicYearId: scope.academicYear.id,
        studentId: input.studentId,
        kind: "APAAR",
      },
    },
    select: { status: true },
  });
  const currentWorkflow = await prisma.studentApaarWorkflow.findUnique({
    where: { studentId: input.studentId },
    select: { status: true, submittedAt: true, generatedAt: true },
  });

  if (input.status === "SUBMITTED" && !apaarSubmissionReady({
    fullName: enrollment.student.fullName,
    penNo: enrollment.student.penNo,
    apaarId: enrollment.student.apaarId,
    consentStatus: consent?.status,
  })) {
    throw new ApiError(409, "Complete the PEN, student name and APAAR consent before submission.");
  }
  if (input.status === "GENERATED" && !/^\d{12}$/.test(input.apaarId || "")) {
    throw new ApiError(400, "Enter the 12-digit APAAR ID before marking the record generated.");
  }
  if (input.status === "REJECTED" && (input.rejectionReason?.trim().length ?? 0) < 3) {
    throw new ApiError(400, "Record a rejection reason.");
  }
  if (enrollment.student.apaarId && input.status !== "GENERATED") {
    throw new ApiError(409, "This student already has an APAAR ID. Keep the workflow marked generated.");
  }

  const now = new Date();
  const submittedAt = input.status === "SUBMITTED"
    ? now
    : input.status === "GENERATED"
      ? currentWorkflow?.submittedAt ?? now
      : input.status === "REJECTED"
        ? currentWorkflow?.submittedAt ?? null
        : null;
  const generatedAt = input.status === "GENERATED"
    ? currentWorkflow?.generatedAt ?? now
    : null;
  return prisma.$transaction(async (tx) => {
    if (input.status === "GENERATED") {
      await tx.student.update({
        where: { id: enrollment.student.id, schoolId: input.actor.schoolId },
        data: { apaarId: input.apaarId },
      });
    }
    const workflow = await tx.studentApaarWorkflow.upsert({
      where: { studentId: input.studentId },
      create: {
        schoolId: input.actor.schoolId,
        studentId: input.studentId,
        status: input.status,
        submissionReference: input.submissionReference || null,
        rejectionReason: input.status === "REJECTED" ? input.rejectionReason || null : null,
        submittedAt,
        generatedAt,
        updatedByUserId: input.actor.userId,
      },
      update: {
        status: input.status,
        submissionReference: input.submissionReference || null,
        rejectionReason: input.status === "REJECTED" ? input.rejectionReason || null : null,
        submittedAt,
        generatedAt,
        updatedByUserId: input.actor.userId,
      },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "STUDENT_RECORDS",
      action: "UPDATE",
      entityType: "APAAR_WORKFLOW",
      entityId: workflow.id,
      summary: `Changed APAAR workflow for ${enrollment.student.fullName || enrollment.student.admissionNo} to ${input.status.toLowerCase().replaceAll("_", " ")}.`,
      metadata: {
        studentId: input.studentId,
        status: input.status,
        hasSubmissionReference: Boolean(input.submissionReference),
        hasRejectionReason: Boolean(input.rejectionReason),
      },
    });
    return workflow;
  });
}

export async function saveUdiseCode(input: { actor: AuditActor; udiseCode: string }) {
  const current = await prisma.schoolAdministrationProfile.findUnique({
    where: { schoolId: input.actor.schoolId },
    select: { profile: true },
  });
  const profile = current?.profile && typeof current.profile === "object" && !Array.isArray(current.profile)
    ? { ...(current.profile as Record<string, Prisma.JsonValue>), udiseCode: input.udiseCode }
    : { udiseCode: input.udiseCode };
  return prisma.$transaction(async (tx) => {
    await tx.schoolAdministrationProfile.upsert({
      where: { schoolId: input.actor.schoolId },
      create: { schoolId: input.actor.schoolId, profile },
      update: { profile },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "SYSTEM",
      action: "UPDATE",
      entityType: "UDISE_CONFIGURATION",
      entityId: input.actor.schoolId,
      summary: "Updated the school UDISE+ code from the compliance workspace.",
    });
    return { udiseCode: input.udiseCode };
  });
}

export async function createComplianceDeadline(input: {
  actor: AuditActor;
  title: string;
  category: "UDISE" | "APAAR" | "ATTENDANCE" | "BOARD" | "OTHER";
  dueDate: string;
  notes?: string;
}) {
  const scope = await complianceScope(input.actor.schoolId);
  if (!scope.academicYear) throw new ApiError(409, "Activate an academic year first.");
  return prisma.$transaction(async (tx) => {
    const deadline = await tx.complianceDeadline.create({
      data: {
        schoolId: input.actor.schoolId,
        academicYearId: scope.academicYear!.id,
        title: input.title,
        category: input.category,
        dueDate: new Date(`${input.dueDate}T00:00:00`),
        notes: input.notes || null,
        createdByUserId: input.actor.userId,
      },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "SYSTEM",
      action: "CREATE",
      entityType: "COMPLIANCE_DEADLINE",
      entityId: deadline.id,
      summary: `Created compliance deadline: ${deadline.title}.`,
    });
    return deadline;
  });
}

export async function updateComplianceDeadline(input: {
  actor: AuditActor;
  deadlineId: string;
  status: "UPCOMING" | "COMPLETED" | "CANCELLED";
}) {
  const existing = await prisma.complianceDeadline.findFirst({
    where: { id: input.deadlineId, schoolId: input.actor.schoolId },
    select: { id: true, title: true },
  });
  if (!existing) throw new ApiError(404, "Compliance deadline not found.");
  return prisma.$transaction(async (tx) => {
    const deadline = await tx.complianceDeadline.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        completedAt: input.status === "COMPLETED" ? new Date() : null,
      },
    });
    await writeAuditLog(tx, {
      actor: input.actor,
      module: "SYSTEM",
      action: "UPDATE",
      entityType: "COMPLIANCE_DEADLINE",
      entityId: existing.id,
      summary: `Changed ${existing.title} to ${input.status.toLowerCase()}.`,
    });
    return deadline;
  });
}

export async function buildUdiseExport(schoolId: string) {
  const overview = await getComplianceOverview(schoolId);
  const headers = [
    "UDISE Code",
    "Academic Year",
    "Admission Number",
    "Student Name",
    "Class",
    "Section",
    "Roll Number",
    "Readiness Score",
    "UDISE Core Ready",
    "APAAR Ready",
    "APAAR Workflow",
    "APAAR Consent",
    "PEN Ready",
    "Parent Contact Available",
    "Readiness Issues",
  ];
  const rows = overview.identityRows.map((row) => [
    overview.scope.udiseCode,
    overview.scope.academicYear?.name ?? "",
    row.admissionNo,
    row.fullName,
    row.className,
    row.sectionName,
    row.rollNo ?? "",
    row.score,
    row.coreReady ? "Yes" : "No",
    row.apaarReady ? "Yes" : "No",
    row.apaarStage,
    row.apaarConsent?.status ?? "PENDING",
    row.penReady ? "Yes" : "No",
    row.parentContactAvailable ? "Yes" : "No",
    row.issues.map((issue) => issue.label).join("; "),
  ]);
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
