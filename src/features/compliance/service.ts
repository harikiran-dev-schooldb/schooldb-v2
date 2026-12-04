import type {
  AttendanceComplianceCaseStatus,
  AttendanceNoticeChannel,
  Prisma,
} from "@/generated/prisma/client";

import { attendanceService } from "@/features/attendance/services/attendance.service";
import { getAnalyticsSettings } from "@/features/reports/analytics-settings";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import {
  READINESS_ISSUE_LABELS,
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

async function complianceScope(schoolId: string) {
  const [academicYear, administration, analyticsSettings] = await Promise.all([
    prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true },
    }),
    prisma.schoolAdministrationProfile.findUnique({
      where: { schoolId },
      select: { profile: true },
    }),
    getAnalyticsSettings(schoolId),
  ]);

  return {
    academicYear,
    udiseCode: profileValue(administration?.profile, "udiseCode"),
    threshold: analyticsSettings.lowAttendanceThreshold,
  };
}

export async function getComplianceOverview(schoolId: string) {
  const scope = await complianceScope(schoolId);
  if (!scope.academicYear) {
    return {
      scope: { academicYear: null, udiseCode: scope.udiseCode, threshold: scope.threshold },
      summary: {
        students: 0,
        readinessScore: 0,
        udiseReady: 0,
        apaarReady: 0,
        penReady: 0,
        lowAttendance: 0,
        openCases: 0,
      },
      identityRows: [],
      attendanceRows: [],
    };
  }

  const [enrollments, attendanceReport, cases] = await Promise.all([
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
          },
        },
      },
    }),
  ]);

  const caseByEnrollment = new Map(cases.map((item) => [item.enrollmentId, item]));
  const enrollmentByStudent = new Map(
    enrollments.map((item) => [item.studentId, item]),
  );
  const identityRows = enrollments.map((enrollment) => {
    const readiness = studentReadiness(enrollment.student);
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
    },
    summary: {
      students: identityRows.length,
      readinessScore: identityRows.length ? Math.round(totalScore / identityRows.length) : 0,
      udiseReady: identityRows.filter((row) => row.coreReady).length,
      apaarReady: identityRows.filter((row) => row.apaarReady).length,
      penReady: identityRows.filter((row) => row.penReady).length,
      lowAttendance: attendanceRows.length,
      openCases: cases.filter((item) => item.status !== "RESOLVED").length,
    },
    identityRows: identityRows
      .toSorted((left, right) => left.score - right.score || left.fullName.localeCompare(right.fullName))
      .slice(0, 250),
    attendanceRows,
  };
}

export async function recordComplianceNotice(input: {
  actor: AuditActor;
  enrollmentId: string;
  channel: AttendanceNoticeChannel;
  evidenceReference?: string;
  notes?: string;
}) {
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
      summary: `Recorded a ${input.channel.toLowerCase().replaceAll("_", " ")} attendance warning.`,
      metadata: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        threshold: scope.threshold,
        attendancePercentage: attendance.attendancePercentage,
      },
    });
    return complianceCase;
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
    row.penReady ? "Yes" : "No",
    row.parentContactAvailable ? "Yes" : "No",
    row.issues.map((issue) => issue.label).join("; "),
  ]);
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
