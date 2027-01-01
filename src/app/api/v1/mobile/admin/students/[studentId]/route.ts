import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { canApproveContactAccess, isContactRequester } from "@/features/contact-access/policy";
import { redactContactPhones } from "@/features/contact-access/preview";
import { hasPermission, PERMISSIONS } from "@/lib/access-control";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { getStudentYearlyPerformance } from "@/features/exams/services/student-yearly-performance.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"]);
    if (!hasModuleAccess(membership, "STUDENTS", "MANAGE")) {
      return ApiResponse.error("You do not have permission to view private student details.", 403);
    }
    const { studentId } = await context.params;
    const requestedYear = new URL(request.url).searchParams.get("academicYearId");
    const canReadAttendance = hasModuleAccess(membership, "ATTENDANCE", "VIEW");
    const canReadFees = hasModuleAccess(membership, "FEES", "VIEW");
    const canReadResults = hasModuleAccess(membership, "LEARNING", "VIEW");
    const canReadDocuments = hasPermission(membership.role, PERMISSIONS.STUDENT_PRIVATE_READ);
    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId: membership.schoolId },
      select: {
        id: true,
        fullName: true,
        admissionNo: true,
        imageUrl: true,
        status: true,
        gender: true,
        dob: true,
        joinedDate: true,
        bloodGroup: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        fatherName: true,
        fatherPhone: true,
        motherName: true,
        motherPhone: true,
        guardianName: true,
        guardianPhone: true,
        guardianRelation: true,
        medicalConditions: true,
        allergies: true,
        transportRequired: true,
        hostelRequired: true,
        parentLinks: {
          where: { active: true },
          select: {
            relationship: true,
            parentUser: { select: { firstName: true, lastName: true, email: true, phone: true } },
          },
        },
        enrollments: {
          where: { schoolId: membership.schoolId },
          orderBy: [{ active: "desc" }, { academicYear: { startDate: "desc" } }, { createdAt: "desc" }],
          distinct: ["academicYearId"],
          select: {
            id: true,
            rollNo: true,
            admissionDate: true,
            academicYearId: true,
            academicYear: { select: { name: true, startDate: true, endDate: true } },
            class: { select: { name: true } },
            section: { select: { name: true } },
            houseAssignment: { select: { house: { select: { name: true, color: true } } } },
          },
        },
      },
    });

    if (!student) return ApiResponse.error("Student not found.", 404);
    const enrollment = student.enrollments.find((item) => item.academicYearId === requestedYear) ??
      student.enrollments[0] ?? null;
    const documents = canReadDocuments ? await prisma.studentDocument.findMany({
      where: { schoolId: membership.schoolId, studentId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, originalName: true, type: true, createdAt: true },
    }) : [];

    const [attendance, installments, marks, yearlyPerformance, attendanceRecords] = enrollment
      ? await Promise.all([
          canReadAttendance ? prisma.attendance.groupBy({
            by: ["status"],
            where: {
              schoolId: membership.schoolId,
              studentId,
              session: { academicYearId: enrollment.academicYearId },
            },
            _count: { _all: true },
          }) : [],
          canReadFees ? prisma.studentFeeInstallment.findMany({
            where: {
              studentFeeItem: {
                studentFee: {
                  schoolId: membership.schoolId,
                  studentEnrollmentId: enrollment.id,
                  active: true,
                },
              },
            },
            select: { payableAmount: true, paidAmount: true, status: true },
          }) : [],
          canReadResults ? prisma.studentExamMark.findMany({
            where: { schoolId: membership.schoolId, studentEnrollmentId: enrollment.id },
            orderBy: { updatedAt: "desc" },
            take: 8,
            select: {
              id: true,
              marksObtained: true,
              status: true,
              examSchedule: {
                select: {
                  maxMarks: true,
                  passMarks: true,
                  subject: { select: { name: true } },
                  exam: { select: { name: true } },
                },
              },
            },
          }) : [],
          canReadResults ? getStudentYearlyPerformance(
            membership.schoolId,
            studentId,
            enrollment.academicYearId,
          ) : null,
          canReadAttendance ? prisma.attendance.findMany({
            where: {
              schoolId: membership.schoolId,
              studentId,
              session: { academicYearId: enrollment.academicYearId },
            },
            orderBy: [{ session: { attendanceDate: "asc" } }, { id: "asc" }],
            select: {
              id: true, status: true, remarks: true,
              session: { select: {
                attendanceDate: true, sessionType: true,
                subject: { select: { name: true } },
              } },
            },
          }) : [],
        ])
      : [[], [], [], null, []];

    const attendanceCounts = Object.fromEntries(
      attendance.map((item) => [item.status.toLowerCase(), item._count._all]),
    );
    const totalAttendance = attendance.reduce((sum, item) => sum + item._count._all, 0);
    const attended = (attendanceCounts.present ?? 0) + (attendanceCounts.late ?? 0);
    const payable = installments.reduce((sum, item) => sum + Number(item.payableAmount), 0);
    const paid = installments.reduce((sum, item) => sum + Number(item.paidAmount), 0);

    const preview = await studentContactReadRestricted(membership);
    return ApiResponse.success({
      contactPrivacyPreview: preview,
      contactAccessAvailable: canApproveContactAccess(membership) || isContactRequester(membership),
      student: {
        ...(preview ? redactContactPhones(student) : student),
        enrollments: undefined,
        parentLinks: undefined,
        dob: student.dob.toISOString().slice(0, 10),
        joinedDate: student.joinedDate?.toISOString().slice(0, 10) ?? null,
      },
      enrollment: enrollment
        ? {
            id: enrollment.id,
            className: enrollment.class.name,
            sectionName: enrollment.section.name,
            academicYear: enrollment.academicYear.name,
            startDate: enrollment.academicYear.startDate,
            endDate: enrollment.academicYear.endDate,
            rollNo: enrollment.rollNo,
            admissionDate: enrollment.admissionDate?.toISOString().slice(0, 10) ?? null,
            houseName: enrollment.houseAssignment?.house.name ?? null,
            houseColor: enrollment.houseAssignment?.house.color ?? null,
          }
        : null,
      parents: [
        ...(student.fatherName || (!preview && student.fatherPhone)
          ? [{ name: student.fatherName || "Father", phone: student.fatherPhone, relationship: "Father" }]
          : []),
        ...(student.motherName || (!preview && student.motherPhone)
          ? [{ name: student.motherName || "Mother", phone: student.motherPhone, relationship: "Mother" }]
          : []),
        ...(student.guardianName || (!preview && student.guardianPhone)
          ? [{ name: student.guardianName || "Guardian", phone: student.guardianPhone,
              relationship: student.guardianRelation || "Guardian" }]
          : []),
        ...student.parentLinks.map((link) => ({
          name: [link.parentUser.firstName, link.parentUser.lastName].filter(Boolean).join(" ") || "Parent",
          phone: link.parentUser.phone,
          email: link.parentUser.email,
          relationship: link.relationship || "Parent",
        })),
      ].map(parent => preview ? redactContactPhones(parent) : parent).filter((parent, index, rows) =>
        rows.findIndex((item) => item.phone ? item.phone === parent.phone : !parent.phone && item.name === parent.name && item.relationship === parent.relationship) === index),
      academicYears: student.enrollments.map((item) => ({ id: item.academicYearId, name: item.academicYear.name })),
      selectedYearId: enrollment?.academicYearId ?? null,
      capabilities: { attendance: canReadAttendance, fees: canReadFees, results: canReadResults, documents: canReadDocuments },
      documents,
      attendance: {
        records: attendanceRecords.map((record) => ({
          id: record.id,
          date: record.session.attendanceDate.toISOString().slice(0, 10),
          sessionType: record.session.sessionType,
          subjectName: record.session.subject?.name ?? null,
          status: record.status,
          remarks: record.remarks,
        })),
        total: totalAttendance,
        present: attendanceCounts.present ?? 0,
        absent: attendanceCounts.absent ?? 0,
        late: attendanceCounts.late ?? 0,
        leave: attendanceCounts.leave ?? 0,
        percentage: totalAttendance ? Math.round((attended / totalAttendance) * 1000) / 10 : 0,
      },
      fees: {
        payable,
        paid,
        outstanding: Math.max(0, payable - paid),
        pendingInstallments: installments.filter((item) =>
          item.status === "PENDING" || item.status === "PARTIAL").length,
      },
      recentResults: marks.map((mark) => ({
        id: mark.id,
        exam: mark.examSchedule.exam.name,
        subject: mark.examSchedule.subject.name,
        obtained: mark.marksObtained === null ? null : Number(mark.marksObtained),
        maximum: Number(mark.examSchedule.maxMarks),
        passMarks: mark.examSchedule.passMarks === null ? null : Number(mark.examSchedule.passMarks),
        status: mark.status,
      })),
      yearlyPerformance: yearlyPerformance?.enrollment && yearlyPerformance.summary
        ? {
            academicYearId: yearlyPerformance.enrollment.academicYearId,
            academicYearName: yearlyPerformance.enrollment.academicYear.name,
            summary: yearlyPerformance.summary,
            attendancePercentage:
              canReadAttendance ? yearlyPerformance.attendance?.attendancePercentage ?? null : null,
            observation: yearlyPerformance.observation,
            exams: yearlyPerformance.exams,
            subjects: yearlyPerformance.subjects,
          }
        : null,
    });
  });
}
