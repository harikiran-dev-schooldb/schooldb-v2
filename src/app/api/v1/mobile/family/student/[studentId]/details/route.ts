import { buildFamilyAgenda } from "@/features/unified-operations/family-agenda";
import { attendanceService } from "@/features/attendance/services/attendance.service";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { getStudentYearlyPerformance } from "@/features/exams/services/student-yearly-performance.service";
import { homeworkService } from "@/features/homework/services/homework.service";
import { studentFeeLedgerService } from "@/features/student-fees/services/student-fee-ledger.service";
import { studentFeeService } from "@/features/student-fees/services/student-fee.service";
import { timetableService } from "@/features/timetable/services/timetable.service";
import { audienceVisibility } from "@/features/audiences/types";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { notifyLeaveRequestSubmitted } from "@/features/notifications/events";
import { requireStudentAccess } from "@/lib/student-access";
import { z } from "zod";

const leaveRequestSchema = z.object({
  startDate: z.string().date(),
  endDate: z.string().date(),
  reason: z.string().trim().min(5).max(2000),
});

const cancelLeaveSchema = z.object({ requestId: z.string().min(1) });

function dateAtUtcMidnight(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const { studentId } = await params;
    const { membership, student, enrollment } = await requireStudentAccess(
      undefined,
      studentId,
    );

    const attendanceAcademicYears = await prisma.studentEnrollment.findMany({
      where: { schoolId: membership.schoolId, studentId },
      orderBy: { academicYear: { startDate: "desc" } },
      distinct: ["academicYearId"],
      select: {
        academicYearId: true,
        academicYear: {
          select: { name: true, startDate: true, endDate: true, active: true },
        },
      },
    });
    const requestedAcademicYearId = new URL(request.url).searchParams.get(
      "academicYearId",
    );
    const selectedAttendanceAcademicYear =
      attendanceAcademicYears.find(
        (item) => item.academicYearId === requestedAcademicYearId,
      ) ??
      attendanceAcademicYears.find((item) => item.academicYear.active) ??
      attendanceAcademicYears.find(
        (item) => item.academicYearId === enrollment?.academicYearId,
      ) ??
      attendanceAcademicYears[0] ??
      null;

    const [
      attendance,
      homework,
      assignments,
      results,
      timetable,
      leaveRequests,
      publishedCalendarEvents,
      examSchedule,
      transport,
      libraryLoans,
      documents,
      yearlyPerformance,
    ] = await Promise.all([
      selectedAttendanceAcademicYear
        ? attendanceService.studentAttendanceReport(
            membership.schoolId,
            studentId,
            selectedAttendanceAcademicYear.academicYearId,
          )
        : null,
      enrollment
        ? homeworkService.studentList(membership.schoolId, enrollment)
        : [],
      studentFeeService.list(membership.schoolId, studentId),
      enrollment
        ? studentExamService.listResults(membership.schoolId, enrollment)
        : [],
      enrollment
        ? timetableService.classView(
            membership.schoolId,
            enrollment.academicYearId,
            enrollment.classId,
            enrollment.sectionId,
          )
        : [],
      prisma.leaveRequest.findMany({
        where: { schoolId: membership.schoolId, studentId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.schoolCalendarEvent.findMany({
        where: {
          schoolId: membership.schoolId,
          archived: false,
          OR: audienceVisibility([student]),
        },
        orderBy: [{ startDate: "asc" }, { title: "asc" }],
        take: 500,
      }),
      enrollment
        ? studentExamService.listSchedule(membership.schoolId, enrollment)
        : [],
      enrollment
        ? prisma.studentTransportAssignment.findFirst({
            where: {
              schoolId: membership.schoolId,
              studentEnrollmentId: enrollment.id,
              active: true,
              route: { active: true },
              stop: { active: true },
            },
            orderBy: { createdAt: "desc" },
            select: {
              pickupEnabled: true,
              dropEnabled: true,
              startDate: true,
              notes: true,
              route: {
                select: {
                  code: true,
                  name: true,
                  pickupStart: true,
                  dropStart: true,
                  vehicle: {
                    select: {
                      registrationNo: true,
                      name: true,
                      type: true,
                      driverName: true,
                      driverPhone: true,
                      attendantName: true,
                      attendantPhone: true,
                    },
                  },
                  stops: {
                    where: { active: true },
                    orderBy: { sequence: "asc" },
                    select: {
                      id: true,
                      name: true,
                      sequence: true,
                      pickupTime: true,
                      dropTime: true,
                    },
                  },
                },
              },
              stop: {
                select: {
                  id: true,
                  name: true,
                  pickupTime: true,
                  dropTime: true,
                  monthlyFee: true,
                },
              },
            },
          })
        : null,
      prisma.libraryLoan.findMany({
        where: {
          schoolId: membership.schoolId,
          studentEnrollment: { studentId },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          issuedAt: true,
          dueAt: true,
          returnedAt: true,
          renewedCount: true,
          fineAmount: true,
          copy: {
            select: {
              barcode: true,
              book: { select: { title: true, author: true, shelf: true } },
            },
          },
        },
      }),
      prisma.studentDocument.findMany({
        where: {
          schoolId: membership.schoolId,
          studentId,
          visibleToFamily: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          type: true,
          name: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          notes: true,
          createdAt: true,
        },
      }),
      getStudentYearlyPerformance(
        membership.schoolId,
        studentId,
        selectedAttendanceAcademicYear?.academicYearId,
      ),
    ]);

    const ledgers = (
      await Promise.all(
        assignments.map((assignment) =>
          studentFeeLedgerService.get(assignment.id, membership.schoolId),
        ),
      )
    ).filter((ledger) => ledger !== null);

    const feeSummary = ledgers.reduce(
      (total, ledger) => ({
        payable: total.payable + ledger.summary.payable,
        paid: total.paid + ledger.summary.paid,
        outstanding: total.outstanding + ledger.summary.outstanding,
      }),
      { payable: 0, paid: 0, outstanding: 0 },
    );

    const combinedCalendarEvents = [...publishedCalendarEvents.map((event) => ({
      id: `school:${event.id}`,
      title: event.title,
      description: event.description,
      category: event.category,
      startDate: event.startDate,
      endDate: event.endDate,
      targetLabel: event.targetLabel,
    })), ...examSchedule.map((schedule) => ({
      id: `exam:${schedule.id}`,
      title: `${schedule.exam.name}: ${schedule.subject.name}`,
      description: [schedule.startTime, schedule.endTime].filter(Boolean).join(" – ") || null,
      category: "EXAM",
      startDate: schedule.examDate,
      endDate: schedule.examDate,
      targetLabel: "Exam schedule",
    })), ...homework.filter((item) => item.dueDate !== null).map((item) => ({
      id: `homework:${item.id}`,
      title: item.title,
      description: item.subject?.name ? `${item.subject.name} homework deadline` : "Homework deadline",
      category: "HOMEWORK",
      startDate: item.dueDate!,
      endDate: item.dueDate!,
      targetLabel: "Homework",
    })), ...ledgers.flatMap((ledger) => {
      const installment = ledger.installments.find(
        (candidate) => candidate.outstanding > 0,
      );

      return installment ? [{
        id: `fee:${installment.id}`,
        title: `${installment.name} due`,
        description: `${ledger.studentFee.feePlan.name} · ${installment.feeCategory.name}`,
        category: "FEE_DEADLINE",
        startDate: installment.dueDate,
        endDate: installment.dueDate,
        targetLabel: "Fees",
      }] : [];
    })].sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

    const agenda=buildFamilyAgenda([
      ...homework.map(item=>({id:item.id,title:item.title,date:item.dueDate,kind:"HOMEWORK" as const})),
      ...examSchedule.filter(item=>item.exam.status==="PUBLISHED").map(item=>({id:item.id,title:`${item.exam.name}: ${item.subject.name}`,date:item.examDate,kind:"EXAM" as const})),
      ...publishedCalendarEvents.map(item=>({id:item.id,title:item.title,date:item.startDate,kind:"EVENT" as const})),
      ...ledgers.flatMap(ledger=>ledger.installments.filter(item=>item.outstanding>0).map(item=>({id:item.id,title:item.name,date:item.dueDate,kind:"FEE" as const}))),
    ],membership.role==="PARENT");
    return ApiResponse.success({
      agenda,
      attendanceAcademicYears: attendanceAcademicYears.map((item) => ({
        id: item.academicYearId,
        name: item.academicYear.name,
        startDate: item.academicYear.startDate,
        endDate: item.academicYear.endDate,
        active: item.academicYear.active,
      })),
      selectedAttendanceAcademicYearId:
        selectedAttendanceAcademicYear?.academicYearId ?? null,
      attendance: attendance
        ? {
            summary: attendance.summary,
            records: attendance.records.map((record) => ({
              id: record.id,
              date: record.session.attendanceDate,
              sessionType: record.session.sessionType,
              subjectName: record.session.subject?.name ?? null,
              status: record.status,
              remarks: record.remarks,
            })),
          }
        : null,
      homework: homework.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        subjectName: item.subject?.name ?? "General",
        assignedDate: item.assignedDate,
        dueDate: item.dueDate,
      })),
      fees: {
        summary: feeSummary,
        installments: ledgers.flatMap((ledger) =>
          ledger.installments.map((installment) => ({
            id: installment.id,
            planName: ledger.studentFee.feePlan.name,
            categoryName: installment.feeCategory.name,
            name: installment.name,
            dueDate: installment.dueDate,
            payableAmount: installment.payableAmount,
            paidAmount: installment.paidAmount,
            outstanding: installment.outstanding,
            status: installment.status,
          })),
        ),
        payments: ledgers.flatMap((ledger) =>
          ledger.payments.map((payment) => ({
            id: payment.id,
            receiptNo: payment.receiptNo,
            paymentDate: payment.paymentDate,
            amount: payment.amount,
            paymentMode: payment.paymentMode,
          })),
        ),
      },
      results: results.map((result) => ({
        id: result.id,
        name: result.name,
        startDate: result.startDate,
        endDate: result.endDate,
        obtained: result.obtained,
        maximum: result.maximum,
        percentage: result.percentage,
        status: result.status,
        subjects: result.subjects.map((subject) => ({
          id: subject.id,
          subjectName: subject.subject.name,
          examDate: subject.examDate,
          marksObtained: subject.marksObtained,
          maxMarks: subject.maxMarks,
          passMarks: subject.passMarks,
          status: subject.status,
          remarks: subject.remarks,
        })),
      })),
      yearlyPerformance: yearlyPerformance?.enrollment && yearlyPerformance.summary
        ? {
            academicYearId: yearlyPerformance.enrollment.academicYearId,
            academicYearName: yearlyPerformance.enrollment.academicYear.name,
            className: yearlyPerformance.enrollment.class.name,
            sectionName: yearlyPerformance.enrollment.section.name,
            rollNo: yearlyPerformance.enrollment.rollNo,
            summary: yearlyPerformance.summary,
            attendancePercentage:
              yearlyPerformance.attendance?.attendancePercentage ?? null,
            observation: yearlyPerformance.observation,
            exams: yearlyPerformance.exams,
            subjects: yearlyPerformance.subjects,
          }
        : null,
      timetable: timetable
        .filter((entry) => entry.active && entry.teacherAllocation.active)
        .map((entry) => ({
          id: entry.id,
          day: entry.day,
          periodName: entry.period.name,
          displayOrder: entry.period.displayOrder,
          startTime: entry.period.startTime,
          endTime: entry.period.endTime,
          subjectName: entry.teacherAllocation.subject.name,
          teacherName: entry.teacherAllocation.teacher.fullName,
        })),
      leaveRequests: leaveRequests.map((request) => ({
        id: request.id,
        startDate: request.startDate,
        endDate: request.endDate,
        reason: request.reason,
        status: request.status,
        decisionNote: request.decisionNote,
        createdAt: request.createdAt,
      })),
      calendarEvents: combinedCalendarEvents,
      transport: transport
        ? {
            pickupEnabled: transport.pickupEnabled,
            dropEnabled: transport.dropEnabled,
            startDate: transport.startDate,
            notes: transport.notes,
            routeCode: transport.route.code,
            routeName: transport.route.name,
            routePickupStart: transport.route.pickupStart,
            routeDropStart: transport.route.dropStart,
            stop: {
              ...transport.stop,
              monthlyFee:
                transport.stop.monthlyFee === null
                  ? null
                  : Number(transport.stop.monthlyFee),
            },
            vehicle: transport.route.vehicle,
            stops: transport.route.stops,
          }
        : null,
      libraryLoans: libraryLoans.map((loan) => ({
        id: loan.id,
        title: loan.copy.book.title,
        author: loan.copy.book.author,
        barcode: loan.copy.barcode,
        shelf: loan.copy.book.shelf,
        issuedAt: loan.issuedAt,
        dueAt: loan.dueAt,
        returnedAt: loan.returnedAt,
        renewedCount: loan.renewedCount,
        fineAmount: Number(loan.fineAmount),
        status: loan.returnedAt
          ? "RETURNED"
          : loan.dueAt < new Date()
            ? "OVERDUE"
            : "BORROWED",
      })),
      documents,
    });
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const { studentId } = await params;
    const context = await requireStudentAccess(undefined, studentId);
    if (!context.enrollment) {
      throw new ApiError(400, "This student does not have an active enrollment.");
    }

    const parsed = leaveRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "Choose valid dates and enter a reason of at least 5 characters.");
    }

    const startDate = dateAtUtcMidnight(parsed.data.startDate);
    const endDate = dateAtUtcMidnight(parsed.data.endDate);
    const durationDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    if (endDate < startDate) {
      throw new ApiError(400, "The end date must be the same as or later than the start date.");
    }
    if (durationDays > 90) {
      throw new ApiError(400, "A single leave request cannot exceed 90 days.");
    }

    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        schoolId: context.membership.schoolId,
        studentId,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      select: { id: true },
    });
    if (overlapping) {
      throw new ApiError(409, "This student already has a pending or approved request for these dates.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const leave = await tx.leaveRequest.create({ data: {
        schoolId: context.membership.schoolId,
        studentId,
        enrollmentId: context.enrollment.id,
        requestedBy: context.membership.userId,
        startDate,
        endDate,
        reason: parsed.data.reason,
      } });
      await tx.studentActivity.create({ data: {
        schoolId: context.membership.schoolId, studentId, enrollmentId: context.enrollment.id,
        performedByUserId: context.membership.userId, type: "LEAVE_REQUEST_CREATED",
        title: "Leave request submitted", description: parsed.data.reason,
        sourceType: "LEAVE_REQUEST", sourceId: leave.id,
        metadata: { requestId: leave.id, startDate: startDate.toISOString(), endDate: endDate.toISOString() },
      } });
      return leave;
    });
    await notifyLeaveRequestSubmitted(created.id, context.membership.schoolId).catch((error) => {
      console.error("Unable to create leave request notification", error);
    });
    return ApiResponse.success({ id: created.id }, "Leave request submitted.", 201);
  });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const { studentId } = await params;
    const context = await requireStudentAccess(undefined, studentId);
    const parsed = cancelLeaveSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(400, "Leave request is required.");

    const updated = await prisma.leaveRequest.updateMany({
      where: {
        id: parsed.data.requestId,
        schoolId: context.membership.schoolId,
        studentId,
        status: "PENDING",
      },
      data: { status: "CANCELLED" },
    });
    if (updated.count !== 1) {
      throw new ApiError(409, "This leave request can no longer be cancelled.");
    }
    await prisma.studentActivity.create({ data: {
      schoolId: context.membership.schoolId, studentId, enrollmentId: context.enrollment?.id,
      performedByUserId: context.membership.userId, type: "LEAVE_REQUEST_UPDATED",
      title: "Leave request cancelled", sourceType: "LEAVE_REQUEST_CANCELLED", sourceId: parsed.data.requestId,
      metadata: { requestId: parsed.data.requestId, status: "CANCELLED" },
    } });
    return ApiResponse.success({ id: parsed.data.requestId }, "Leave request cancelled.");
  });
}
