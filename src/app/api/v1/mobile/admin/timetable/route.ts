import { WeekDay } from "@/generated/prisma/client";
import { timetableService } from "@/features/timetable/services/timetable.service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const VALID_MODES = new Set(["class", "teacher", "daily"]);
const VALID_DAYS: WeekDay[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

function todaySchoolWeekday(): WeekDay {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  })
    .format(new Date())
    .toUpperCase();

  return VALID_DAYS.includes(weekday as WeekDay)
    ? (weekday as WeekDay)
    : "MONDAY";
}

export async function GET(req: Request) {
  return apiHandler(async () => {
    const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const schoolId = membership.schoolId;
    const { searchParams } = new URL(req.url);

    const rawMode = (searchParams.get("mode") ?? "class").toLowerCase();
    const mode = VALID_MODES.has(rawMode) ? rawMode : "class";

    const [academicYears, classes, teachers, schoolPeriods] = await Promise.all([
      prisma.academicYear.findMany({
        where: { schoolId },
        orderBy: [{ active: "desc" }, { startDate: "desc" }],
        select: { id: true, name: true, active: true },
      }),
      prisma.class.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          sections: {
            where: { active: true },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true },
          },
        },
      }),
      prisma.teacher.findMany({
        where: { schoolId, active: true },
        orderBy: [{ fullName: "asc" }],
        select: { id: true, fullName: true },
      }),
      prisma.period.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          displayOrder: true,
          startTime: true,
          endTime: true,
        },
      }),
    ]);

    const requestedYearId = searchParams.get("academicYearId") ?? "";
    const selectedYear =
      academicYears.find((y) => y.id === requestedYearId) ??
      academicYears.find((y) => y.active) ??
      academicYears[0] ??
      null;
    const academicYearId = selectedYear?.id ?? "";

    const requestedClassId = searchParams.get("classId") ?? "";
    const selectedClass =
      classes.find((c) => c.id === requestedClassId) ??
      classes.find((c) => c.sections.length > 0) ??
      classes[0] ??
      null;
    const classId = selectedClass?.id ?? "";

    const requestedSectionId = searchParams.get("sectionId") ?? "";
    const selectedSection =
      selectedClass?.sections.find((s) => s.id === requestedSectionId) ??
      selectedClass?.sections[0] ??
      null;
    const sectionId = selectedSection?.id ?? "";

    const requestedTeacherId = searchParams.get("teacherId") ?? "";
    const selectedTeacher =
      teachers.find((t) => t.id === requestedTeacherId) ?? teachers[0] ?? null;
    const teacherId = selectedTeacher?.id ?? "";

    const requestedDay = (searchParams.get("day") ?? "").toUpperCase();
    const day: WeekDay = VALID_DAYS.includes(requestedDay as WeekDay)
      ? (requestedDay as WeekDay)
      : todaySchoolWeekday();

    let rows: Awaited<ReturnType<typeof timetableService.classView>> = [];
    if (academicYearId) {
      if (mode === "class" && classId && sectionId) {
        rows = await timetableService.classView(
          schoolId,
          academicYearId,
          classId,
          sectionId,
        );
      } else if (mode === "teacher" && teacherId) {
        rows = await timetableService.teacherView(
          schoolId,
          academicYearId,
          teacherId,
        );
      } else if (mode === "daily") {
        rows = await timetableService.dailyView(schoolId, academicYearId, day);
      }
    }

    const periodMap = new Map(
      schoolPeriods.map((period) => [period.id, period]),
    );
    for (const row of rows) {
      if (!periodMap.has(row.period.id)) {
        periodMap.set(row.period.id, {
          id: row.period.id,
          name: row.period.name,
          displayOrder: row.period.displayOrder,
          startTime: row.period.startTime,
          endTime: row.period.endTime,
        });
      }
    }
    const periods = Array.from(periodMap.values()).sort(
      (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
    );

    const entries = rows.map((row) => ({
      id: row.id,
      day: row.day,
      periodId: row.period.id,
      periodName: row.period.name,
      periodOrder: row.period.displayOrder,
      startTime: row.period.startTime,
      endTime: row.period.endTime,
      subjectId: row.teacherAllocation.subject.id,
      subjectName: row.teacherAllocation.subject.name,
      teacherId: row.teacherAllocation.teacher.id,
      teacherName: row.teacherAllocation.teacher.fullName,
      classId: row.teacherAllocation.class.id,
      className: row.teacherAllocation.class.name,
      sectionId: row.teacherAllocation.section.id,
      sectionName: row.teacherAllocation.section.name,
    }));

    return ApiResponse.success({
      mode,
      today: todaySchoolWeekday(),
      selected: {
        academicYearId,
        classId,
        sectionId,
        teacherId,
        day,
      },
      options: {
        academicYears,
        classes,
        teachers,
      },
      periods,
      entries,
    });
  });
}
