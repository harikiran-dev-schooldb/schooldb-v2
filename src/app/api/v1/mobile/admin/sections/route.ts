import { studentRepository } from "@/features/students/repositories/student.repository";
import { outstandingFeesService } from "@/features/fees/services/outstanding-fees.service";
import { feePaymentAcademicYearFilter, getFeeCollectionTotals } from "@/features/fees/services/fee-dashboard.service";
import type { Prisma } from "@/generated/prisma/client";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";
import { studentContactReadRestricted } from "@/features/contact-access/enforcement";

const PAGE_SIZE = 20;
const VALID_SECTIONS = new Set([
  "students", "teachers", "classes", "attendance", "fees", "leave", "queries",
  "timetable", "exams", "calendar", "fee-collection", "admissions", "library",
  "transport", "inventory", "birthdays",
  "staff", "visitors", "health", "pickup", "maintenance",
  "workflows",
]);

const SECTION_MODULES: Record<string, StaffPermissionModule> = {
  students: "STUDENTS",
  teachers: "ACADEMICS",
  classes: "ACADEMICS",
  attendance: "ATTENDANCE",
  fees: "FEES",
  leave: "CALENDAR",
  queries: "SUPPORT",
  timetable: "TIMETABLE",
  exams: "LEARNING",
  calendar: "CALENDAR",
  "fee-collection": "FEES",
  admissions: "ADMISSIONS",
  library: "LIBRARY",
  transport: "TRANSPORT",
  inventory: "INVENTORY",
  birthdays: "STUDENT_RECORDS",
  staff: "STAFF",
  visitors: "FRONT_OFFICE",
  health: "FRONT_OFFICE",
  pickup: "FRONT_OFFICE",
  maintenance: "FRONT_OFFICE",
  workflows: "SUPPORT",
};

const YEAR_SECTIONS = new Set(["attendance", "fees", "fee-collection", "leave", "exams", "timetable"]);
const examStatuses = ["DRAFT", "PUBLISHED", "COMPLETED", "CANCELLED"] as const;
const ticketStatuses = ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED", "REOPENED"] as const;
const openTicketStatuses = ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING", "REOPENED"] as const;

const BIRTHDAY_PERIODS = new Set(["TODAY", "WEEK", "MONTH"]);

function indiaDateParts(value: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(value);
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
    day: Number(parts.find((part) => part.type === "day")?.value),
  };
}

function schoolDate() {
  const parts = indiaDateParts(new Date());
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function parseIsoDate(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function parseIsoMonth(value: string | null, fallback: Date): { year: number; month: number } {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split("-").map(Number);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return { year, month };
    }
  }
  return { year: fallback.getUTCFullYear(), month: fallback.getUTCMonth() + 1 };
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const membership = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "RECEPTIONIST",
    ]);
    const { searchParams } = new URL(request.url);
    const section = searchParams.get("section") ?? "";
    if (!VALID_SECTIONS.has(section)) return ApiResponse.error("Unknown admin section.", 400);
    const modules: StaffPermissionModule[] = section === "teachers"
      ? ["ACADEMICS", "STAFF"] : [SECTION_MODULES[section]];
    if (!modules.some((module) => hasModuleAccess(membership, module, "VIEW"))) {
      return ApiResponse.error("You do not have permission to view this section.", 403);
    }
    const page = Math.max(1, Math.min(1000, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1));
    const query = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const classId = (searchParams.get("classId") ?? "").trim();
    const sectionId = (searchParams.get("sectionId") ?? "").trim();
    const gender = (searchParams.get("gender") ?? "").toUpperCase();
    const isRteParam = searchParams.get("isRte") ?? "";
    const isRte = isRteParam === "true" ? true : isRteParam === "false" ? false : undefined;
    const requestedBirthdayPeriod = (searchParams.get("period") ?? "MONTH").toUpperCase();
    const birthdayPeriod = BIRTHDAY_PERIODS.has(requestedBirthdayPeriod)
      ? requestedBirthdayPeriod
      : "MONTH";
    const text = query ? { contains: query, mode: "insensitive" as const } : undefined;
    const skip = (page - 1) * PAGE_SIZE;
    const schoolId = membership.schoolId;
    const privacyEnforced = section === "students" && await studentContactReadRestricted(membership);
    const status = searchParams.get("status") ?? "ALL";
    const years = YEAR_SECTIONS.has(section) ? await prisma.academicYear.findMany({
      where: { schoolId }, select: { id: true, name: true, active: true },
      orderBy: { startDate: "desc" },
    }) : [];
    const requestedYear = searchParams.get("academicYearId");
    const yearId = years.find((year) => year.id === requestedYear)?.id;
    const activeYearId = years.find((year) => year.active)?.id;
    const today = schoolDate();

    if (section === "workflows") {
      const canSeeConfidential = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role);
      const where = {
        schoolId,
        AND: [
          ...(text ? [{ OR: [{ title: text }, { description: text }] }] : []),
          ...(canSeeConfidential
            ? []
            : [{ OR: [{ confidential: false }, { ownerUserId: membership.userId }, { createdByUserId: membership.userId }] }]),
        ],
      };
      const [total, workflows] = await Promise.all([
        prisma.strategicWorkflow.count({ where }),
        prisma.strategicWorkflow.findMany({
          where,
          orderBy: [{ status: "asc" }, { priority: "desc" }, { dueAt: "asc" }, { updatedAt: "desc" }],
          skip,
          take: PAGE_SIZE,
          select: {
            id: true,
            type: true,
            title: true,
            description: true,
            status: true,
            priority: true,
            dueAt: true,
            confidential: true,
            owner: { select: { firstName: true, lastName: true, email: true } },
            studentEnrollment: {
              select: {
                student: { select: { fullName: true, admissionNo: true } },
                class: { select: { name: true } },
                section: { select: { name: true } },
              },
            },
          },
        }),
      ]);
      return ApiResponse.success({
        section,
        total,
        page,
        pageSize: PAGE_SIZE,
        rows: workflows.map((workflow) => {
          const student = workflow.studentEnrollment;
          const owner = workflow.owner
            ? [workflow.owner.firstName, workflow.owner.lastName].filter(Boolean).join(" ") || workflow.owner.email
            : "Unassigned";
          return {
            id: workflow.id,
            title: workflow.title,
            subtitle: `${workflow.type.replaceAll("_", " ")} · ${workflow.priority}`,
            detail: [
              student && `${student.student.fullName || student.student.admissionNo} · ${student.class.name}-${student.section.name}`,
              `Owner ${owner}`,
              workflow.dueAt && `Due ${workflow.dueAt.toISOString()}`,
              workflow.confidential && "Confidential",
            ].filter(Boolean).join(" · ") || workflow.description || "No additional details",
            status: workflow.status,
          };
        }),
      });
    }

    if (section === "staff") {
      const today = schoolDate();
      const where = { schoolId, active: true,
        ...(text ? { OR: [{ fullName: text }, { employeeId: text }, { designation: text }] } : {}) };
      const [total, teachers] = await Promise.all([
        prisma.teacher.count({ where }),
        prisma.teacher.findMany({ where, orderBy: { fullName: "asc" }, skip, take: PAGE_SIZE,
          select: { id: true, fullName: true, employeeId: true, designation: true,
            staffAttendances: { where: { date: today }, take: 1,
              select: { status: true, checkIn: true, checkOut: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: teachers.map((teacher) => {
          const attendance = teacher.staffAttendances[0];
          return { id: teacher.id, title: teacher.fullName,
            subtitle: `${teacher.employeeId} · ${teacher.designation || "Staff"}`,
            detail: attendance
              ? [attendance.checkIn && `In ${attendance.checkIn}`, attendance.checkOut && `Out ${attendance.checkOut}`]
                  .filter(Boolean).join(" · ") || "Attendance recorded"
              : "Attendance not recorded today",
            status: attendance?.status || "NOT MARKED" };
        }) });
    }

    if (section === "visitors") {
      const where = { schoolId, ...(text ? { OR: [
        { visitorName: text }, ...(!privacyEnforced ? [{ phone: text }] : []), { purpose: text }, { personToMeet: text },
        { gatePassCode: text },
      ] } : {}) };
      const [total, visitors] = await Promise.all([
        prisma.visitorLog.count({ where }),
        prisma.visitorLog.findMany({ where, orderBy: { checkInAt: "desc" }, skip, take: PAGE_SIZE }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: visitors.map((visitor) => ({ id: visitor.id, title: visitor.visitorName,
          subtitle: privacyEnforced ? visitor.gatePassCode : `${visitor.gatePassCode} · ${visitor.phone}`,
          detail: `${visitor.purpose}${visitor.personToMeet ? ` · Meeting ${visitor.personToMeet}` : ""}`,
          status: visitor.status })) });
    }

    if (section === "health") {
      const where = { schoolId, student: { status: "ACTIVE" as const,
        ...(text ? { OR: [{ fullName: text }, { admissionNo: text }] } : {}) } };
      const [total, visits] = await Promise.all([
        prisma.studentHealthVisit.count({ where }),
        prisma.studentHealthVisit.findMany({ where, orderBy: { occurredAt: "desc" }, skip, take: PAGE_SIZE,
          include: { student: { select: { fullName: true, admissionNo: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: visits.map((visit) => ({ id: visit.id, title: visit.student.fullName,
          subtitle: `${visit.student.admissionNo} · ${visit.occurredAt.toISOString().slice(0, 10)}`,
          detail: `${visit.complaint} · ${visit.actionTaken}`,
          status: visit.disposition })) });
    }

    if (section === "pickup") {
      const where = { schoolId, student: { status: "ACTIVE" as const,
        ...(text ? { OR: [{ fullName: text }, { admissionNo: text }] } : {}) } };
      const [total, authorizations] = await Promise.all([
        prisma.pickupAuthorization.count({ where }),
        prisma.pickupAuthorization.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE,
          include: { student: { select: { fullName: true, admissionNo: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: authorizations.map((authorization) => ({ id: authorization.id,
          title: authorization.student.fullName,
          subtitle: `${authorization.student.admissionNo} · ${authorization.authorizedName}`,
          detail: privacyEnforced
            ? `${authorization.relationship} · Contact protected · Code ${authorization.pickupCode}`
            : `${authorization.relationship} · ${authorization.phone} · Code ${authorization.pickupCode}`,
          status: authorization.status })) });
    }

    if (section === "maintenance") {
      const where = { schoolId, ...(text ? { OR: [
        { title: text }, { ticketNo: text }, { description: text }, { location: text },
      ] } : {}) };
      const [total, tickets] = await Promise.all([
        prisma.maintenanceTicket.count({ where }),
        prisma.maintenanceTicket.findMany({ where,
          orderBy: [{ status: "asc" }, { createdAt: "desc" }], skip, take: PAGE_SIZE }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: tickets.map((ticket) => ({ id: ticket.id, title: ticket.title,
          subtitle: `${ticket.ticketNo} · ${ticket.category}${ticket.location ? ` · ${ticket.location}` : ""}`,
          detail: ticket.description, status: ticket.status })) });
    }

    if (section === "students") {
      const where = { schoolId, status: "ACTIVE" as const,
        ...(gender === "MALE" || gender === "FEMALE" || gender === "OTHER"
          ? { gender: gender as "MALE" | "FEMALE" | "OTHER" } : {}),
        ...(isRte !== undefined ? { isRte } : {}),
        ...(text ? { OR: [
          { fullName: text }, { admissionNo: text }, ...(!privacyEnforced ? [
          { phone: text }, { alternatePhone: text }, { fatherPhone: text }, { motherPhone: text },
          { guardianPhone: text },
          ] : []),
        ] } : {}),
        ...(classId || sectionId ? { enrollments: { some: {
          active: true,
          ...(classId ? { classId } : {}),
          ...(sectionId ? { sectionId } : {}),
          academicYear: { active: true },
        } } } : {}) };
      const [total, students, classes, sections] = await Promise.all([
        prisma.student.count({ where }),
        studentRepository.list(where, { skip, take: PAGE_SIZE, enrollmentWhere: { active: true, academicYear: { active: true }, ...(classId ? { classId } : {}), ...(sectionId ? { sectionId } : {}) } }),
        prisma.class.findMany({
          where: {
            schoolId,
            active: true,
            enrollments: { some: { active: true, academicYear: { active: true } } },
          },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        }),
        prisma.section.findMany({
          where: {
            active: true,
            class: { schoolId, active: true },
            enrollments: { some: { active: true, academicYear: { active: true } } },
          },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, classId: true },
        }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        classes, sections,
        rows: students.map((student) => ({ id: student.id,
          title: student.fullName || student.admissionNo,
          subtitle: `Admission ${student.admissionNo}`,
          detail: student.enrollments[0]
            ? `${student.enrollments[0].class.name} · ${student.enrollments[0].section.name}` : "Not enrolled",
          status: "ACTIVE" })) });
    }

    if (section === "teachers") {
      const where = { schoolId, active: true,
        ...(text ? { OR: [{ fullName: text }, { employeeId: text }, { designation: text }] } : {}) };
      const [total, teachers] = await Promise.all([
        prisma.teacher.count({ where }),
        prisma.teacher.findMany({ where, orderBy: { fullName: "asc" }, skip, take: PAGE_SIZE,
          select: { id: true, fullName: true, employeeId: true, designation: true } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: teachers.map((teacher) => ({ id: teacher.id, title: teacher.fullName,
          subtitle: teacher.designation || "Teacher", detail: `Employee ${teacher.employeeId}`, status: "ACTIVE" })) });
    }

    if (section === "classes") {
      const where = { schoolId, active: true,
        ...(text ? { OR: [{ name: text }, { code: text }] } : {}) };
      const [total, classes] = await Promise.all([
        prisma.class.count({ where }),
        prisma.class.findMany({ where, orderBy: [{ displayOrder: "asc" }, { name: "asc" }], skip, take: PAGE_SIZE,
          select: { id: true, name: true, code: true,
            _count: { select: { sections: true, enrollments: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: classes.map((item) => ({ id: item.id, title: item.name,
          subtitle: `${item._count.sections} sections`, detail: `${item._count.enrollments} enrollments`,
          status: item.code || "" })) });
    }

    if (section === "attendance") {
      const attendanceYearId = requestedYear?.toUpperCase() === "ALL" ? undefined : (yearId ?? activeYearId);
      const parsedFrom = parseIsoDate(searchParams.get("fromDate"));
      const parsedTo = parseIsoDate(searchParams.get("toDate"));
      let rangeStart = parsedFrom ?? parsedTo ?? today;
      let rangeEnd = parsedTo ?? parsedFrom ?? today;
      if (rangeStart > rangeEnd) {
        [rangeStart, rangeEnd] = [rangeEnd, rangeStart];
      }
      const dateFilter: Prisma.DateTimeFilter =
        rangeStart.getTime() === rangeEnd.getTime()
          ? { equals: rangeStart }
          : { gte: rangeStart, lte: rangeEnd };
      const where: Prisma.AttendanceSessionWhereInput = {
        schoolId,
        attendanceDate: dateFilter,
        ...(attendanceYearId ? { academicYearId: attendanceYearId } : {}),
        ...(status === "UNMARKED" ? { locked: false, records: { none: {} } } : {}),
        ...(status === "LOCKED" ? { locked: true } : {}),
        ...(status === "OPEN" ? { locked: false } : {}),
        ...(text ? { OR: [
        { class: { name: text } }, { section: { name: text } },
      ] } : {}) };

      const { year: calYear, month: calMonth } = parseIsoMonth(
        searchParams.get("calendarMonth"),
        rangeStart,
      );
      const monthStart = new Date(Date.UTC(calYear, calMonth - 1, 1));
      const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();
      const monthEnd = new Date(Date.UTC(calYear, calMonth - 1, daysInMonth));

      const [total, sessions, totalSections, monthSessions, monthEvents] = await Promise.all([
        prisma.attendanceSession.count({ where }),
        prisma.attendanceSession.findMany({ where,
          orderBy: [{ attendanceDate: "desc" }, { createdAt: "desc" }], skip, take: PAGE_SIZE,
          select: { id: true, attendanceDate: true, sessionType: true, locked: true,
            class: { select: { name: true } }, section: { select: { name: true } },
            _count: { select: { records: true } } } }),
        prisma.section.count({ where: { active: true, class: { schoolId, active: true } } }),
        prisma.attendanceSession.findMany({
          where: {
            schoolId,
            ...(attendanceYearId ? { academicYearId: attendanceYearId } : {}),
            attendanceDate: { gte: monthStart, lte: monthEnd },
          },
          select: {
            attendanceDate: true,
            sectionId: true,
            _count: { select: { records: true } },
          },
        }),
        prisma.schoolCalendarEvent.findMany({
          where: {
            schoolId,
            archived: false,
            startDate: { lte: monthEnd },
            endDate: { gte: monthStart },
          },
          select: { title: true, category: true, startDate: true, endDate: true },
        }),
      ]);

      const markedSectionsByDay = new Map<string, Set<string>>();
      const sessionsCountByDay = new Map<string, number>();
      for (const s of monthSessions) {
        const key = s.attendanceDate.toISOString().slice(0, 10);
        sessionsCountByDay.set(key, (sessionsCountByDay.get(key) ?? 0) + 1);
        if (s._count.records > 0) {
          let set = markedSectionsByDay.get(key);
          if (!set) {
            set = new Set<string>();
            markedSectionsByDay.set(key, set);
          }
          set.add(s.sectionId);
        }
      }

      const calendarDays = [];
      for (let day = 1; day <= daysInMonth; day += 1) {
        const current = new Date(Date.UTC(calYear, calMonth - 1, day));
        const key = current.toISOString().slice(0, 10);
        const dayOfWeek = current.getUTCDay();
        const holidayEvent = monthEvents.find(
          (ev) =>
            ev.category.toUpperCase().includes("HOLIDAY") &&
            ev.startDate <= current &&
            ev.endDate >= current,
        );
        const otherEvent = !holidayEvent
          ? monthEvents.find((ev) => ev.startDate <= current && ev.endDate >= current)
          : undefined;
        const markedCount = markedSectionsByDay.get(key)?.size ?? 0;
        const sessionsCount = sessionsCountByDay.get(key) ?? 0;
        let dayStatus: "MARKED" | "PARTIAL" | "UNMARKED" | "HOLIDAY" | "WEEKEND" | "UPCOMING";
        if (holidayEvent) {
          dayStatus = "HOLIDAY";
        } else if (markedCount > 0 && (totalSections === 0 || markedCount >= totalSections)) {
          dayStatus = "MARKED";
        } else if (markedCount > 0) {
          dayStatus = "PARTIAL";
        } else if (dayOfWeek === 0) {
          dayStatus = "WEEKEND";
        } else if (current > today) {
          dayStatus = "UPCOMING";
        } else {
          dayStatus = "UNMARKED";
        }
        calendarDays.push({
          date: key,
          status: dayStatus,
          markedSections: markedCount,
          sessionsCount,
          holidayTitle: holidayEvent?.title ?? null,
          eventTitle: otherEvent?.title ?? null,
        });
      }

      return ApiResponse.success({
        section,
        total,
        page,
        pageSize: PAGE_SIZE,
        years,
        selectedYearId: attendanceYearId ?? "",
        fromDate: rangeStart.toISOString().slice(0, 10),
        toDate: rangeEnd.toISOString().slice(0, 10),
        calendar: {
          month: `${calYear}-${String(calMonth).padStart(2, "0")}`,
          today: today.toISOString().slice(0, 10),
          totalSections,
          days: calendarDays,
        },
        rows: sessions.map((session) => ({ id: session.id,
          title: `${session.class.name} · ${session.section.name}`,
          subtitle: session.attendanceDate.toISOString().slice(0, 10),
          detail: `${session.sessionType || "DAILY"} · ${session._count.records} attendance records`,
          status: session.locked ? "LOCKED" : "OPEN",
          locked: session.locked })),
      });
    }

    if (section === "fees") {
      const feeYearId = yearId ?? activeYearId;
      const where = { schoolId, status: "SUCCESS" as const,
        ...feePaymentAcademicYearFilter(feeYearId),
        ...(status === "TODAY" ? { paymentDate: { gte: today, lt: new Date(today.getTime() + 86_400_000) } } : {}),
        ...(text ? { OR: [
          { receiptNo: text },
          { studentEnrollment: { student: { OR: [{ fullName: text }, { admissionNo: text }] } } },
        ] } : {}) };
      const [total, payments, dashboard] = await Promise.all([
        prisma.feePayment.count({ where }),
        prisma.feePayment.findMany({ where, orderBy: { paymentDate: "desc" }, skip, take: PAGE_SIZE,
          select: { id: true, receiptNo: true, amount: true, paymentDate: true, paymentMode: true,
            studentEnrollment: { select: { student: { select: { id: true, fullName: true, admissionNo: true } } } } } }),
        feeYearId ? getFeeCollectionTotals(schoolId, feeYearId) : null,
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE, years,
        selectedYearId: feeYearId,
        summary: dashboard ? [
          { label: "Collected this month", value: `₹${dashboard.thisMonth.toLocaleString("en-IN")}` },
          { label: "Collected today", value: `₹${dashboard.today.toLocaleString("en-IN")}` },
        ] : [],
        rows: payments.map((payment) => ({ id: payment.id,
          title: payment.studentEnrollment.student.fullName || payment.studentEnrollment.student.admissionNo,
          subtitle: [payment.receiptNo, payment.paymentDate.toISOString().slice(0, 10)].filter(Boolean).join(" · "),
          detail: `₹${Number(payment.amount).toLocaleString("en-IN")}`,
          status: payment.paymentMode })) });
    }

    if (section === "leave") {
      const leaveYearId = requestedYear === "ALL" ? undefined : (yearId ?? activeYearId);
      const selectedStatus = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"].includes(status) ? status : undefined;
      const where: Prisma.LeaveRequestWhereInput = {
        schoolId,
        ...(leaveYearId ? { enrollment: { academicYearId: leaveYearId } } : {}),
        ...(selectedStatus ? { status: selectedStatus } : {}),
        ...(text ? { OR: [
        { reason: text }, { student: { OR: [{ fullName: text }, { admissionNo: text }] } },
      ] } : {}) };
      const [total, pendingTotal] = await Promise.all([
        prisma.leaveRequest.count({ where }),
        !selectedStatus || selectedStatus === "PENDING"
          ? prisma.leaveRequest.count({ where: { ...where, status: "PENDING" } }) : 0,
      ]);
      // Pending decisions are the actionable records on this screen. Page across the
      // pending and completed groups separately so an older rejected request can never
      // push a newer pending request onto a later page.
      const pendingSkip = Math.min(skip, pendingTotal);
      const pendingTake = Math.min(PAGE_SIZE, Math.max(0, pendingTotal - pendingSkip));
      const completedSkip = Math.max(0, skip - pendingTotal);
      const completedTake = PAGE_SIZE - pendingTake;
      const [pendingRequests, completedRequests] = await Promise.all([
        pendingTake > 0 ? prisma.leaveRequest.findMany({
          where: { ...where, status: "PENDING" }, orderBy: { createdAt: "desc" },
          skip: pendingSkip, take: pendingTake,
          select: {
            id: true, startDate: true, endDate: true, reason: true, status: true,
            student: { select: { fullName: true, admissionNo: true } },
            enrollment: {
              select: {
                class: { select: { name: true } },
                section: { select: { name: true } },
              },
            },
          },
        })
        : Promise.resolve([]),
        completedTake > 0 ? prisma.leaveRequest.findMany({
          where: { AND: [where, { NOT: { status: "PENDING" } }] }, orderBy: { createdAt: "desc" },
          skip: completedSkip, take: completedTake,
          select: {
            id: true, startDate: true, endDate: true, reason: true, status: true,
            student: { select: { fullName: true, admissionNo: true } },
            enrollment: {
              select: {
                class: { select: { name: true } },
                section: { select: { name: true } },
              },
            },
          },
        })
        : Promise.resolve([]),
      ]);
      const requests = [...pendingRequests, ...completedRequests];
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE, years, selectedYearId: leaveYearId ?? "",
        rows: requests.map((item) => ({ id: item.id,
          title: item.student.fullName || item.student.admissionNo,
          subtitle: `${item.enrollment.class.name} · ${item.enrollment.section.name} · ${item.startDate.toISOString().slice(0, 10)} to ${item.endDate.toISOString().slice(0, 10)}`,
          detail: item.reason, status: item.status })) });
    }

    if (section === "timetable") {
      const timetableYearId = yearId ?? activeYearId;
      const where = { schoolId, active: true,
        ...(timetableYearId ? { academicYearId: timetableYearId } : { academicYear: { active: true } }),
        ...(text ? { OR: [
          { period: { name: text } },
          { teacherAllocation: { subject: { name: text } } },
          { teacherAllocation: { teacher: { fullName: text } } },
          { teacherAllocation: { class: { name: text } } },
          { teacherAllocation: { section: { name: text } } },
        ] } : {}) };
      const [total, entries] = await Promise.all([
        prisma.timetable.count({ where }),
        prisma.timetable.findMany({ where,
          orderBy: [{ day: "asc" }, { period: { displayOrder: "asc" } }], skip, take: PAGE_SIZE,
          select: { id: true, day: true,
            period: { select: { name: true, startTime: true, endTime: true } },
            teacherAllocation: { select: {
              class: { select: { name: true } }, section: { select: { name: true } },
              subject: { select: { name: true } }, teacher: { select: { fullName: true } },
            } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE, years, selectedYearId: timetableYearId,
        rows: entries.map((item) => ({ id: item.id,
          title: `${item.teacherAllocation.class.name} · ${item.teacherAllocation.section.name}`,
          subtitle: `${item.day.replaceAll("_", " ")} · ${item.period.name} · ${item.period.startTime}–${item.period.endTime}`,
          detail: `${item.teacherAllocation.subject.name} · ${item.teacherAllocation.teacher.fullName}`,
          status: "ACTIVE" })) });
    }

    if (section === "exams") {
      const examYearId = requestedYear === "ALL" ? undefined : (yearId ?? activeYearId);
      const examStatus = examStatuses.find((value) => value === status);
      const where = { schoolId, active: true, ...(examYearId ? { academicYearId: examYearId } : {}),
        ...(examStatus ? { status: examStatus } : {}), ...(text ? { name: text } : {}) };
      const [total, exams] = await Promise.all([
        prisma.exam.count({ where }),
        prisma.exam.findMany({ where, orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
          skip, take: PAGE_SIZE,
          select: { id: true, name: true, status: true, startDate: true, endDate: true,
            academicYear: { select: { name: true } }, _count: { select: { schedules: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE, years, selectedYearId: examYearId ?? "",
        rows: exams.map((item) => ({ id: item.id, title: item.name,
          subtitle: item.startDate
            ? `${item.startDate.toISOString().slice(0, 10)}${item.endDate ? ` to ${item.endDate.toISOString().slice(0, 10)}` : ""}`
            : item.academicYear.name,
          detail: `${item._count.schedules} exam schedules`, status: item.status })) });
    }

    if (section === "calendar") {
      const parsedFrom = parseIsoDate(searchParams.get("fromDate"));
      const parsedTo = parseIsoDate(searchParams.get("toDate"));
      const dateRangeWhere: Prisma.SchoolCalendarEventWhereInput =
        parsedFrom && parsedTo
          ? { startDate: { lte: parsedTo }, endDate: { gte: parsedFrom } }
          : parsedFrom
            ? { startDate: { lte: parsedFrom }, endDate: { gte: parsedFrom } }
            : status === "UPCOMING"
              ? { endDate: { gte: today } }
              : status === "PAST"
                ? { endDate: { lt: today } }
                : {};
      const where: Prisma.SchoolCalendarEventWhereInput = {
        schoolId,
        archived: false,
        ...dateRangeWhere,
        ...(text ? { OR: [
          { title: text }, { description: text }, { targetLabel: text },
        ] } : {}),
      };
      const { year: calYear, month: calMonth } = parseIsoMonth(
        searchParams.get("calendarMonth"),
        parsedFrom ?? today,
      );
      const monthStart = new Date(Date.UTC(calYear, calMonth - 1, 1));
      const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();
      const monthEnd = new Date(Date.UTC(calYear, calMonth - 1, daysInMonth));

      const [total, events, monthEvents] = await Promise.all([
        prisma.schoolCalendarEvent.count({ where }),
        prisma.schoolCalendarEvent.findMany({ where, orderBy: [{ startDate: status === "UPCOMING" ? "asc" : "desc" }, { title: "asc" }],
          skip, take: PAGE_SIZE,
          select: { id: true, title: true, description: true, category: true,
            startDate: true, endDate: true, targetLabel: true } }),
        prisma.schoolCalendarEvent.findMany({
          where: {
            schoolId,
            archived: false,
            startDate: { lte: monthEnd },
            endDate: { gte: monthStart },
          },
          orderBy: [{ startDate: "asc" }, { title: "asc" }],
          select: { title: true, category: true, startDate: true, endDate: true },
        }),
      ]);

      const calendarDays = [];
      for (let day = 1; day <= daysInMonth; day += 1) {
        const current = new Date(Date.UTC(calYear, calMonth - 1, day));
        const key = current.toISOString().slice(0, 10);
        const dayOfWeek = current.getUTCDay();
        const dayEvents = monthEvents.filter(
          (ev) => ev.startDate <= current && ev.endDate >= current,
        );
        const holidayEvent = dayEvents.find((ev) => ev.category.toUpperCase().includes("HOLIDAY"));
        const examEvent = !holidayEvent
          ? dayEvents.find((ev) => ev.category.toUpperCase().includes("EXAM"))
          : undefined;
        const otherEvent = !holidayEvent && !examEvent ? dayEvents[0] : undefined;
        let dayStatus: "HOLIDAY" | "EXAM" | "EVENT" | "WEEKEND" | "UPCOMING" | "";
        if (holidayEvent) {
          dayStatus = "HOLIDAY";
        } else if (examEvent) {
          dayStatus = "EXAM";
        } else if (otherEvent) {
          dayStatus = "EVENT";
        } else if (dayOfWeek === 0) {
          dayStatus = "WEEKEND";
        } else if (current > today) {
          dayStatus = "UPCOMING";
        } else {
          dayStatus = "";
        }
        calendarDays.push({
          date: key,
          status: dayStatus,
          markedSections: 0,
          sessionsCount: dayEvents.length,
          holidayTitle: holidayEvent?.title ?? null,
          eventTitle: (examEvent ?? otherEvent)?.title ?? null,
        });
      }

      return ApiResponse.success({
        section,
        total,
        page,
        pageSize: PAGE_SIZE,
        calendar: {
          month: `${calYear}-${String(calMonth).padStart(2, "0")}`,
          today: today.toISOString().slice(0, 10),
          totalSections: 0,
          days: calendarDays,
        },
        rows: events.map((item) => ({ id: item.id, title: item.title,
          subtitle: `${item.startDate.toISOString().slice(0, 10)}${item.endDate > item.startDate ? ` to ${item.endDate.toISOString().slice(0, 10)}` : ""} · ${item.targetLabel}`,
          detail: item.description || "School calendar event", status: item.category })),
      });
    }

    if (section === "fee-collection") {
      const academicYearId = yearId ?? activeYearId;
      const result = await outstandingFeesService.list({
        schoolId, academicYearId, search: query, searchInstallmentNames: true,
        dueBefore: status === "OVERDUE" ? today : undefined, page, pageSize: PAGE_SIZE,
      });
      return ApiResponse.success({
        section, total: result.pagination.total, page, pageSize: PAGE_SIZE, years,
        selectedYearId: academicYearId,
        summary: [{ label: status === "OVERDUE" ? "Overdue balance" : "Outstanding balance",
          value: `₹${result.summary.outstanding.toLocaleString("en-IN")}` }],
        rows: result.rows.map((item) => ({
          id: item.id, studentId: item.student.id, title: item.student.fullName || item.student.admissionNo,
          subtitle: `${item.class.name} · ${item.section.name} · Due ${item.dueDate.toISOString().slice(0, 10)}`,
          detail: `${item.installmentName} · ₹${item.outstanding.toLocaleString("en-IN")}`,
          status: item.status,
        })),
      });
    }

    if (section === "admissions") {
      const where = { schoolId, ...(text ? { OR: [
        { studentName: text }, { applicationNo: text },
        { applyingClass: { name: text } }, { preferredSection: { name: text } },
      ] } : {}) };
      const [total, applications] = await Promise.all([
        prisma.admissionApplication.count({ where }),
        prisma.admissionApplication.findMany({ where, orderBy: { submittedAt: "desc" }, skip, take: PAGE_SIZE,
          select: { id: true, applicationNo: true, studentName: true, status: true, submittedAt: true,
            applyingClass: { select: { name: true } }, preferredSection: { select: { name: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: applications.map((item) => ({ id: item.id, title: item.studentName,
          subtitle: `${item.applicationNo} · ${item.submittedAt.toISOString().slice(0, 10)}`,
          detail: `${item.applyingClass.name}${item.preferredSection ? ` · ${item.preferredSection.name}` : ""}`,
          status: item.status })) });
    }

    if (section === "library") {
      const where = { schoolId, active: true,
        ...(text ? { OR: [
          { title: text }, { author: text }, { accessionNo: text },
          { category: { name: text } },
        ] } : {}) };
      const [total, books] = await Promise.all([
        prisma.libraryBook.count({ where }),
        prisma.libraryBook.findMany({ where, orderBy: [{ title: "asc" }, { author: "asc" }],
          skip, take: PAGE_SIZE,
          select: { id: true, title: true, author: true, accessionNo: true, shelf: true,
            category: { select: { name: true } }, _count: { select: { copies: true } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: books.map((book) => {
          const shelfLabel = book.shelf?.trim();
          const formattedShelf = shelfLabel
            ? /^shelf\b/i.test(shelfLabel) ? shelfLabel : `Shelf ${shelfLabel}`
            : "";
          return { id: book.id, title: book.title,
            subtitle: `${book.author} · ${book.accessionNo}`,
            detail: `${book._count.copies} ${book._count.copies === 1 ? "copy" : "copies"}${formattedShelf ? ` · ${formattedShelf}` : ""}`,
            status: book.category?.name || "UNCATEGORIZED" };
        }) });
    }

    if (section === "transport") {
      const where = { schoolId, active: true,
        ...(text ? { OR: [
          { name: text }, { code: text }, { vehicle: { registrationNo: text } },
          { vehicle: { driverName: text } },
        ] } : {}) };
      const [total, routes] = await Promise.all([
        prisma.transportRoute.count({ where }),
        prisma.transportRoute.findMany({ where, orderBy: [{ name: "asc" }, { code: "asc" }],
          skip, take: PAGE_SIZE,
          select: { id: true, name: true, code: true, pickupStart: true, dropStart: true,
            vehicle: { select: { registrationNo: true, capacity: true, driverName: true } },
            _count: { select: {
              stops: { where: { active: true } },
              assignments: { where: { active: true } },
            } } } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: routes.map((route) => ({ id: route.id, title: route.name,
          subtitle: `${route.code} · ${route._count.stops} stops · ${route._count.assignments} students`,
          detail: route.vehicle
            ? `${route.vehicle.registrationNo} · ${route.vehicle.driverName} · ${route.vehicle.capacity} seats`
            : "No vehicle assigned",
          status: route.vehicle ? "ACTIVE" : "NEEDS VEHICLE" })) });
    }

    if (section === "inventory") {
      const where = { schoolId, active: true,
        ...(text ? { OR: [
          { name: text }, { assetCode: text }, { category: text }, { location: text },
          { custodian: text },
        ] } : {}) };
      const [total, items] = await Promise.all([
        prisma.inventoryItem.count({ where }),
        prisma.inventoryItem.findMany({ where, orderBy: [{ category: "asc" }, { name: "asc" }],
          skip, take: PAGE_SIZE,
          select: { id: true, name: true, assetCode: true, category: true, location: true,
            quantity: true, reorderLevel: true, condition: true, custodian: true } }),
      ]);
      return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
        rows: items.map((item) => ({ id: item.id, title: item.name,
          subtitle: `${item.assetCode} · ${item.category}`,
          detail: `${item.quantity} in stock${item.location ? ` · ${item.location}` : ""}${item.custodian ? ` · ${item.custodian}` : ""}`,
          status: item.quantity <= item.reorderLevel ? "LOW STOCK" : item.condition })) });
    }

    if (section === "birthdays") {
      const students = await prisma.student.findMany({
        where: { schoolId, status: "ACTIVE",
          ...(text ? { OR: [{ fullName: text }, { admissionNo: text }] } : {}) },
        select: { id: true, fullName: true, admissionNo: true, dob: true,
          enrollments: { where: { active: true, academicYear: { active: true } }, take: 1,
            select: { class: { select: { name: true } }, section: { select: { name: true } } } } },
      });
      const indiaToday = indiaDateParts(new Date());
      const today = new Date(Date.UTC(indiaToday.year, indiaToday.month - 1, indiaToday.day));
      const birthdays = students.map((student) => {
        const birthdayMonth = student.dob.getUTCMonth();
        const birthdayDay = student.dob.getUTCDate();
        let occurrence = new Date(Date.UTC(indiaToday.year, birthdayMonth, birthdayDay));
        if (birthdayPeriod !== "MONTH" && occurrence < today) {
          occurrence = new Date(Date.UTC(indiaToday.year + 1, birthdayMonth, birthdayDay));
        }
        const daysAway = Math.round((occurrence.getTime() - today.getTime()) / 86_400_000);
        return { student, occurrence, daysAway, birthdayMonth };
      }).filter((item) => {
        if (birthdayPeriod === "TODAY") return item.daysAway === 0;
        if (birthdayPeriod === "WEEK") return item.daysAway >= 0 && item.daysAway <= 7;
        return item.birthdayMonth === indiaToday.month - 1;
      }).sort((left, right) => left.occurrence.getTime() - right.occurrence.getTime() ||
          (left.student.fullName || left.student.admissionNo)
            .localeCompare(right.student.fullName || right.student.admissionNo));
      const rows = birthdays.slice(skip, skip + PAGE_SIZE).map(({ student, occurrence, daysAway }) => ({
        id: student.id,
        title: student.fullName || student.admissionNo,
        subtitle: student.enrollments[0]
          ? `${student.enrollments[0].class.name} · ${student.enrollments[0].section.name}`
          : `Admission ${student.admissionNo}`,
        detail: occurrence.toISOString().slice(0, 10),
        status: daysAway === 0
          ? "TODAY"
          : daysAway === 1
            ? "TOMORROW"
            : daysAway > 1
              ? `IN ${daysAway} DAYS`
              : occurrence.toLocaleDateString("en-IN", { month: "short", day: "numeric", timeZone: "UTC" }).toUpperCase(),
      }));
      return ApiResponse.success({
        section,
        period: birthdayPeriod,
        total: birthdays.length,
        page,
        pageSize: PAGE_SIZE,
        rows,
      });
    }

    const canManageSupport = hasModuleAccess(membership, "SUPPORT", "MANAGE");
    const searchScope = text ? { OR: [
      { subject: text }, { ticketNo: text }, { description: text },
    ] } : {};
    const visibilityScope = canManageSupport
      ? {}
      : { OR: [{ createdById: membership.userId }, { assignedToId: membership.userId }] };
    const ticketStatus = ticketStatuses.find((value) => value === status);
    const where: Prisma.SupportTicketWhereInput = {
      schoolId,
      source: "PARENT_QR",
      ...(status === "ACTIVE" ? { status: { in: [...openTicketStatuses] } } : {}),
      ...(ticketStatus ? { status: ticketStatus } : {}),
      AND: [searchScope, visibilityScope],
    };
    const [total, queries] = await Promise.all([
      prisma.supportTicket.count({ where }),
      prisma.supportTicket.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE,
        select: { id: true, ticketNo: true, subject: true, status: true, priority: true, createdAt: true } }),
    ]);
    return ApiResponse.success({ section, total, page, pageSize: PAGE_SIZE,
      rows: queries.map((item) => ({ id: item.id, title: item.subject,
        subtitle: `${item.ticketNo} · ${item.createdAt.toISOString().slice(0, 10)}`,
        detail: item.priority, status: item.status })) });
  });
}
