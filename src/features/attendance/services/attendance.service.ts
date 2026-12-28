import { AttendanceStatus, Prisma } from "@/generated/prisma/client";

import { timetableRepository } from "@/features/timetable/repositories/timetable.repository";

import {
  AttendanceFormOutput
} from "../schemas/attendance.schema";

import {
  AttendanceSessionFormOutput,
} from "../schemas/attendance-session.schema";

import { attendanceRepository } from "../repositories/attendance.repository";
import { calculateAttendance } from "./attendance-calculator";
import {
  compareStudentsByRollNumber,
  isLowAttendance,
} from "./attendance-threshold";
import { rankAttendanceStudents } from "./attendance-ranking";
import { academicYearRepository } from "@/features/academic-years/repositories/academic-year.repository";
import { classRepository } from "@/features/classes/repositories/class.repository";
import { sectionRepository } from "@/features/sections/repositories/section.repository";

async function validateDailySessionTarget(
  schoolId: string,
  academicYearId: string,
  classId: string,
  sectionId: string,
) {
  const [academicYear, schoolClass, section] = await Promise.all([
    academicYearRepository.findById(academicYearId, schoolId),
    classRepository.findById(classId, schoolId),
    sectionRepository.findById(sectionId, schoolId),
  ]);

  if (!academicYear) throw new Error("Academic year not found.");
  if (!schoolClass) throw new Error("Class not found.");
  if (!section || section.classId !== classId) {
    throw new Error("Selected section does not belong to the selected class.");
  }
}



export const attendanceService = {
  async list(
    schoolId: string,
    query: {
      page: number;
      pageSize: number;
      search?: string;
    }
  ) {
    const skip =
      (query.page - 1) * query.pageSize;

    const where: Prisma.AttendanceWhereInput = {
      schoolId,

      ...(query.search && {
        student: {
          OR: [
            {
              fullName: {
                contains: query.search,
                mode: "insensitive",
              },
            },
            {
              admissionNo: {
                contains: query.search,
                mode: "insensitive",
              },
            },
          ],
        },
      }),
    };

    const [data, total] =
      await Promise.all([
        attendanceRepository.list(where, {
          skip,
          take: query.pageSize,
        }),

        attendanceRepository.count(where),
      ]);

    return {
      data,

      total,

      page: query.page,

      pageSize: query.pageSize,

      totalPages: Math.ceil(
        total / query.pageSize
      ),
    };
  },

  async get(
    id: string,
    schoolId: string
  ) {
    const attendance =
      await attendanceRepository.get(
        id,
        schoolId
      );

    if (!attendance) {
      throw new Error(
        "Attendance not found."
      );
    }

    return attendance;
  },

  async createSession(
  schoolId: string,
  input: AttendanceSessionFormOutput
) {
  if (input.sessionType === "PERIOD") {
    if (!input.timetableId) {
      throw new Error(
        "Timetable is required for period attendance."
      );
    }

    const timetable =
      await timetableRepository.getAttendanceInfo(
        input.timetableId,
        schoolId
      );

    if (!timetable) {
      throw new Error(
        "Timetable not found."
      );
    }

    const allocation =
      timetable.teacherAllocation;

    const session =
      await attendanceRepository.findSession(
        schoolId,
        allocation.academicYearId,
        allocation.classId,
        allocation.sectionId,
        timetable.periodId,
        new Date(input.attendanceDate)
      );

    if (session) {
      return session;
    }

    return attendanceRepository.createSession({
      school: {
        connect: {
          id: schoolId,
        },
      },

      academicYear: {
        connect: {
          id: allocation.academicYearId,
        },
      },

      teacher: {
        connect: {
          id: allocation.teacherId,
        },
      },

      subject: {
        connect: {
          id: allocation.subjectId,
        },
      },

      class: {
        connect: {
          id: allocation.classId,
        },
      },

      section: {
        connect: {
          id: allocation.sectionId,
        },
      },

      period: {
        connect: {
          id: timetable.periodId,
        },
      },

      sessionType: "PERIOD",

      attendanceDate: new Date(
        input.attendanceDate
      ),

      remarks: input.remarks,
    });
  }

if (
  input.sessionType === "DAILY" ||
  input.sessionType === "MORNING" ||
  input.sessionType === "AFTERNOON"
) {
  await validateDailySessionTarget(
    schoolId,
    input.academicYearId,
    input.classId,
    input.sectionId,
  );

  const session =
    await attendanceRepository.findSessionByType(
      schoolId,
      input.academicYearId,
      input.classId,
      input.sectionId,
      input.sessionType,
      new Date(input.attendanceDate)
    );

  if (session) {
    return session;
  }

  return attendanceRepository.createSession({
    school: {
      connect: {
        id: schoolId,
      },
    },

    academicYear: {
      connect: {
        id: input.academicYearId,
      },
    },

    class: {
      connect: {
        id: input.classId,
      },
    },

    section: {
      connect: {
        id: input.sectionId,
      },
    },

    sessionType: input.sessionType,

    attendanceDate: new Date(
      input.attendanceDate
    ),

    remarks: input.remarks,
  });
}
  throw new Error(
    `Attendance session type ${input.sessionType} is not implemented yet.`
  );
},

  async markAttendance(
  schoolId: string,
  input: AttendanceFormOutput,
  finalize = false,
) {
  return attendanceRepository.bulkMarkAttendance(
    schoolId,
    input,
    finalize,
  );
},

  async studentAttendance(
    schoolId: string,
    studentId: string
  ) {
    return attendanceRepository.studentAttendance(
      schoolId,
      studentId
    );
  },

  async classAttendance(
    schoolId: string,
    classId: string,
    sectionId: string
  ) {
    return attendanceRepository.classAttendance(
      schoolId,
      classId,
      sectionId
    );
  },

  async todayAttendance(
    schoolId: string
  ) {
    return attendanceRepository.todayAttendance(
      schoolId,
      new Date()
    );
  },


async getSession(
  schoolId: string,
  sessionId: string
) {
  const session =
    await attendanceRepository.getSessionStudents(
      schoolId,
      sessionId
    );

  if (!session) {
    throw new Error(
      "Attendance session not found."
    );
  }

  const enrollments =
  await attendanceRepository.getAttendanceStudents(
    schoolId,
    session.academicYearId,
    session.classId,
    session.sectionId
  );

  const students = enrollments.map((enrollment) => {
  const attendance = session.records.find(
    (record) =>
      record.studentId === enrollment.studentId
  );

  return {
    studentId: enrollment.studentId,

    rollNo: enrollment.rollNo ?? 0,

    admissionNo: enrollment.student.admissionNo,

    fullName: enrollment.student.fullName,

    status: attendance?.status ?? "PRESENT",

    remarks: attendance?.remarks ?? "",
  };
});

  return {
    session,

    students,
  };
},

async listSessions(
  schoolId: string,
  query: {
    page: number;
    pageSize: number;
    academicYearId?: string;
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
    date?: string;
    status?: "COMPLETED" | "PENDING";
    scope?: Prisma.AttendanceSessionWhereInput;
  }
) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 25;

  const date = query.date
    ? new Date(query.date)
    : undefined;

  const options = {
    academicYearId:
      query.academicYearId || undefined,

    syllabusId:
      query.syllabusId || undefined,

    branchId:
      query.branchId || undefined,

    classId:
      query.classId || undefined,

    sectionId:
      query.sectionId || undefined,

    date,
    status: query.status,
    scope: query.scope,
  };

  const [sessions, total] =
    await Promise.all([
      attendanceRepository.listSessions(
        schoolId,
        {
          ...options,
          skip: (page - 1) * pageSize,
          take: pageSize,
        }
      ),

      attendanceRepository.countSessions(
        schoolId,
        options
      ),
    ]);

  const data = sessions.map((session) => {
    const present =
      session.records.filter(
        (record) =>
          record.status === "PRESENT"
      ).length;

    const absent =
      session.records.filter(
        (record) =>
          record.status === "ABSENT"
      ).length;

    const late =
      session.records.filter(
        (record) =>
          record.status === "LATE"
      ).length;

    const leave =
      session.records.filter(
        (record) =>
          record.status === "LEAVE"
      ).length;

    return {
      id: session.id,

      attendanceDate:
        session.attendanceDate,

      sessionType:
        session.sessionType,

      academicYearId:
        session.academicYearId,

      academicYearName:
        session.academicYear.name,

      classId:
        session.classId,

      className:
        session.class.name,

      sectionId:
        session.sectionId,

      sectionName:
        session.section.name,

      teacherName:
        session.teacher?.fullName ?? null,

      subjectName:
        session.subject?.name ?? null,

      periodName:
        session.period?.name ?? null,

      totalStudents:
        session.records.length,

      present,
      absent,
      late,
      leave,

      completed: session.locked,
    };
  });

  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(
      total / pageSize
    ),
  };
},


async studentAttendanceReport(
  schoolId: string,
  studentId: string,
  academicYearId: string,
  fromDate?: string,
  toDate?: string
) {
  const academicYear =
    await academicYearRepository.findById(
      academicYearId,
      schoolId
    );

  if (!academicYear) {
    throw new Error(
      "Academic year not found."
    );
  }

  const records =
    await attendanceRepository.studentAttendanceReport(
      schoolId,
      studentId,
      academicYearId,
      fromDate
        ? new Date(`${fromDate}T00:00:00`)
        : undefined,
      toDate
        ? new Date(`${toDate}T23:59:59.999`)
        : undefined
    );

  const summary = calculateAttendance(
    records,
    academicYear.attendanceMode
  );

  return {
    summary,
    records,
  };
},

async classAttendanceReport(
  schoolId: string,
  academicYearId: string,
  classId: string,
  sectionId?: string,
  fromDate?: string,
  toDate?: string
) {
  const academicYear =
    await academicYearRepository.findById(
      academicYearId,
      schoolId
    );

  if (!academicYear) {
    throw new Error(
      "Academic year not found."
    );
  }

  const result =
    await attendanceRepository.classAttendanceReport(
      schoolId,
      academicYearId,
      classId,
      sectionId,
      fromDate
        ? new Date(`${fromDate}T00:00:00`)
        : undefined,
      toDate
        ? new Date(`${toDate}T23:59:59.999`)
        : undefined
    );

  /*
   * Group all attendance records by student.
   *
   * Before:
   *   records.filter() was executed for
   *   every student.
   *
   * Now:
   *   We build the map once and directly
   *   retrieve each student's records.
   */
  const recordsByStudent =
    new Map<
      string,
      typeof result.records
    >();

  for (const record of result.records) {
    const existing =
      recordsByStudent.get(
        record.studentId
      ) ?? [];

    existing.push(record);

    recordsByStudent.set(
      record.studentId,
      existing
    );
  }

  /*
   * Calculate each student's attendance.
   */
  const students =
    result.enrollments.map((enrollment) => {
      const records =
        recordsByStudent.get(
          enrollment.studentId
        ) ?? [];

      const summary =
        calculateAttendance(
          records,
          academicYear.attendanceMode
        );

      return {
        studentId:
          enrollment.studentId,

        rollNo:
          enrollment.rollNo,

        admissionNo:
          enrollment.student.admissionNo,

        fullName:
          enrollment.student.fullName || "Unnamed Student",

        imageUrl:
          enrollment.student.imageUrl,

        section:
          enrollment.section,

        total:
          summary.total,

        present:
          summary.present,

        absent:
          summary.absent,

        late:
          summary.late,

        leave:
          summary.leave,

        attendancePercentage:
          summary.attendancePercentage,
      };
    });

  /*
   * Class-level totals.
   */
  const totalSessions =
    students.reduce(
      (sum, student) =>
        sum + student.total,
      0
    );

  const present =
    students.reduce(
      (sum, student) =>
        sum + student.present,
      0
    );

  const absent =
    students.reduce(
      (sum, student) =>
        sum + student.absent,
      0
    );

  const late =
    students.reduce(
      (sum, student) =>
        sum + student.late,
      0
    );

  const leave =
    students.reduce(
      (sum, student) =>
        sum + student.leave,
      0
    );

  const attendancePercentage =
    totalSessions > 0
      ? Number(
          (
            (present /
              totalSessions) *
            100
          ).toFixed(2)
        )
      : 0;

  return {
    summary: {
      totalStudents:
        students.length,

      totalSessions,

      present,

      absent,

      late,

      leave,

      attendancePercentage,
    },

    students,
  };
},

async attendanceToppers(
  schoolId: string,
  academicYearId: string,
  classId: string,
  options: {
    sectionId?: string;
    fromDate?: string;
    toDate?: string;
    limit: number;
  },
) {
  const [schoolClass, section, report] = await Promise.all([
    classRepository.findById(classId, schoolId),
    options.sectionId
      ? sectionRepository.findById(options.sectionId, schoolId)
      : Promise.resolve(null),
    this.classAttendanceReport(
      schoolId,
      academicYearId,
      classId,
      options.sectionId,
      options.fromDate,
      options.toDate,
    ),
  ]);

  if (!schoolClass) {
    throw new Error("Class not found.");
  }

  if (options.sectionId && (!section || section.classId !== classId)) {
    throw new Error("Selected section does not belong to the selected class.");
  }

  const { eligible, toppers } = rankAttendanceStudents(
    report.students,
    options.limit,
  );

  return {
    scope: {
      class: {
        id: schoolClass.id,
        name: schoolClass.name,
      },
      section: section
        ? {
            id: section.id,
            name: section.name,
          }
        : null,
    },
    requestedLimit: options.limit,
    eligibleStudents: eligible.length,
    studentsWithoutAttendance: report.students.length - eligible.length,
    classAttendancePercentage: report.summary.attendancePercentage,
    toppers,
  };
},

async lowAttendanceReport(
  schoolId: string,
  academicYearId: string,
  classId?: string,
  sectionId?: string,
  fromDate?: string,
  toDate?: string,
  threshold = 75,
  summaryOnly = false,
  syllabusId?: string,
  branchId?: string,
) {
  const academicYear =
    await academicYearRepository.findById(
      academicYearId,
      schoolId,
    );

  if (!academicYear) {
    throw new Error(
      "Academic year not found.",
    );
  }

  if (summaryOnly) {
    const summary =
      await attendanceRepository.lowAttendanceSummary(
        schoolId,
        academicYearId,
        academicYear.attendanceMode,
        threshold,
        classId,
        sectionId,
        fromDate
          ? new Date(`${fromDate}T00:00:00`)
          : undefined,
        toDate
          ? new Date(`${toDate}T23:59:59.999`)
          : undefined,
        true,
        syllabusId,
        branchId,
      );

    return {
      threshold,
      ...summary,
    };
  }

  /*
   * Get all active/enrolled students matching
   * the optional syllabus, branch, class and section filters.
   */
  const enrollments =
    await attendanceRepository.lowAttendanceReport(
      schoolId,
      academicYearId,
      classId,
      sectionId,
      syllabusId,
      branchId,
    );

  if (enrollments.length === 0) {
    return {
      threshold,
      totalStudents: 0,
      lowAttendanceCount: 0,
      studentsWithoutAttendance: 0,
      students: [],
    };
  }

  const studentIds =
    enrollments.map(
      (enrollment) => enrollment.studentId,
    );

  /*
   * Fetch all attendance records in one query.
   */
  const records =
    await attendanceRepository.lowAttendanceRecords(
      schoolId,
      academicYearId,
      studentIds,
      fromDate
        ? new Date(`${fromDate}T00:00:00`)
        : undefined,
      toDate
        ? new Date(`${toDate}T23:59:59.999`)
        : undefined,
    );

  /*
   * Group records by student.
   */
  const recordsByStudent =
    new Map<string, typeof records>();

  for (const record of records) {
    const studentRecords =
      recordsByStudent.get(record.studentId) ?? [];

    studentRecords.push(record);

    recordsByStudent.set(
      record.studentId,
      studentRecords,
    );
  }

  /*
   * Calculate attendance for every enrolled student.
   */
  const results =
    enrollments.map((enrollment) => {
      const studentRecords =
        recordsByStudent.get(
          enrollment.studentId,
        ) ?? [];

      const summary =
        calculateAttendance(
          studentRecords,
          academicYear.attendanceMode,
        );

      return {
        studentId: enrollment.studentId,
        rollNo: enrollment.rollNo,
        class: enrollment.class,
        section: enrollment.section,
        admissionNo: enrollment.student.admissionNo,
        fullName: enrollment.student.fullName,

        total: summary.total,
        present: summary.present,
        absent: summary.absent,
        late: summary.late,
        leave: summary.leave,

        attendancePercentage:
          summary.attendancePercentage,
      };
    });

  /*
   * A student with no attendance opportunities has no percentage yet.
   * Do not turn "no data" into 0%, because that incorrectly flags the
   * student as low attendance.
   */
  const evaluatedResults = results.filter(
    (student) => student.total > 0,
  );

  /*
   * Only students below the selected threshold.
   *
   * Example:
   * Threshold = 75
   * 74.99 = included
   * 75.00 = not included
   */
  const lowAttendance =
    evaluatedResults
      .filter(
        (student) => isLowAttendance(student, threshold),
      )
      .sort(compareStudentsByRollNumber);

  return {
    threshold,

    totalStudents: evaluatedResults.length,

    studentsWithoutAttendance:
      results.length - evaluatedResults.length,

    lowAttendanceCount:
      lowAttendance.length,

    ...(summaryOnly
      ? {}
      : { students: lowAttendance }),
  };
},

async updateAttendance(
  schoolId: string,
  sessionId: string,
  studentId: string,
  status: AttendanceStatus,
  remarks?: string,
) {
  const session =
    await attendanceRepository.findSessionForCorrection(
      sessionId,
      schoolId,
    );

  if (!session) {
    throw new Error(
      "Attendance session not found.",
    );
  }

  if (session.locked) {
    throw new Error(
      "Attendance session is locked and cannot be modified.",
    );
  }

  return attendanceRepository.updateAttendance(
    sessionId,
    studentId,
    schoolId,
    {
      status,
      remarks,
    },
  );
},

async bulkUpdateAttendance(
  schoolId: string,
  sessionId: string,
  changes: {
    studentId: string;
    status: AttendanceStatus;
    remarks?: string;
  }[],
) {
  const session =
    await attendanceRepository.findSessionForCorrection(
      sessionId,
      schoolId,
    );

  if (!session) {
    throw new Error(
      "Attendance session not found.",
    );
  }

  if (session.locked) {
    throw new Error(
      "Attendance session is locked and cannot be modified.",
    );
  }

  return attendanceRepository.bulkUpdateAttendance(
    sessionId,
    schoolId,
    changes,
  );
},

async lockAttendanceSession(
  schoolId: string,
  sessionId: string,
) {
  const session =
    await attendanceRepository.findSessionForCorrection(
      sessionId,
      schoolId,
    );

  if (!session) {
    throw new Error(
      "Attendance session not found.",
    );
  }

  if (session.locked) {
    throw new Error(
      "Attendance session is already locked.",
    );
  }

  const result =
    await attendanceRepository.lockSession(
      sessionId,
      schoolId,
    );

  if (result.count === 0) {
    throw new Error(
      "Attendance session could not be locked.",
    );
  }

  return {
    id: sessionId,
    locked: true,
  };
},

async unlockAttendanceSession(
  schoolId: string,
  sessionId: string,
) {
  const session = await attendanceRepository.findSessionForCorrection(
    sessionId,
    schoolId,
  );

  if (!session) throw new Error("Attendance session not found.");
  if (!session.locked) throw new Error("Attendance session is already unlocked.");

  const result = await attendanceRepository.unlockSession(sessionId, schoolId);
  if (result.count === 0) throw new Error("Attendance session could not be unlocked.");

  return {
    id: sessionId,
    locked: false,
  };
},

async lockAllAttendanceSessions(
  schoolId: string,
  academicYearId: string,
  attendanceDate: string,
) {
  const academicYear =
    await academicYearRepository.findById(
      academicYearId,
      schoolId,
    );

  if (!academicYear) {
    throw new Error(
      "Academic year not found.",
    );
  }

  const date =
    new Date(attendanceDate);

  const sessions =
    await attendanceRepository.getSessionsForLocking(
      schoolId,
      academicYearId,
      date,
    );

  if (sessions.length === 0) {
    throw new Error(
      "No attendance sessions found for this date.",
    );
  }

  /*
   * Only unlocked sessions need to be checked.
   */
  const unlockedSessions =
    sessions.filter(
      (session) => !session.locked,
    );

  if (unlockedSessions.length === 0) {
    return {
      sessionCount: 0,
      lockedCount: 0,
      alreadyLockedCount:
        sessions.length,
      incompleteCount: 0,
      lockedSessionIds: [],
    };
  }

  /*
   * Get unique class + section combinations.
   */
  const pairs = Array.from(
    new Map(
      unlockedSessions.map(
        (session) => [
          `${session.classId}:${session.sectionId}`,
          {
            classId:
              session.classId,
            sectionId:
              session.sectionId,
          },
        ],
      ),
    ).values(),
  );

  const enrollmentCounts =
    await attendanceRepository.getEnrollmentCountsForLocking(
      schoolId,
      academicYearId,
      pairs,
    );

  const enrollmentMap =
    new Map<
      string,
      number
    >();

  for (const item of enrollmentCounts) {
    enrollmentMap.set(
      `${item.classId}:${item.sectionId}`,
      item._count.studentId,
    );
  }

  /*
   * Find incomplete sessions.
   */
  const incompleteSessions =
    unlockedSessions.filter(
      (session) => {
        const key =
          `${session.classId}:${session.sectionId}`;

        const enrolled =
          enrollmentMap.get(key) ?? 0;

        return (
          session._count.records !==
          enrolled
        );
      },
    );

  if (
    incompleteSessions.length > 0
  ) {
    return {
      sessionCount: sessions.length,

      lockedCount: 0,

      alreadyLockedCount:
        sessions.filter(
          (session) => session.locked,
        ).length,

      incompleteCount:
        incompleteSessions.length,

      lockedSessionIds: [],

      message:
        "Some attendance sessions are incomplete and cannot be locked.",

      incompleteSessions:
        incompleteSessions.map(
          (session) => ({
            id: session.id,
            classId: session.classId,
            sectionId:
              session.sectionId,
            periodId:
              session.periodId,
            sessionType:
              session.sessionType,
            marked:
              session._count.records,
            required:
              enrollmentMap.get(
                `${session.classId}:${session.sectionId}`,
              ) ?? 0,
          }),
        ),
    };
  }

  /*
   * All sessions are complete.
   * Lock them in one transaction.
   */
  const result =
    await attendanceRepository.lockAllSessions(
      schoolId,
      academicYearId,
      date,
    );

  return {
    sessionCount: sessions.length,

    lockedCount: result.count,

    alreadyLockedCount:
      sessions.filter(
        (session) => session.locked,
      ).length,

    incompleteCount: 0,

    lockedSessionIds:
      unlockedSessions.map((session) => session.id),
  };
},

async dashboard(
  schoolId: string,
  options: {
    threshold?: number;
    lateCountsAsPresent?: boolean;
  } = {},
) {
  const academicYear =
    await academicYearRepository.getCurrent(
      schoolId,
    );

  if (!academicYear) {
    throw new Error(
      "No active academic year found.",
    );
  }

  const [totalStudents, sessions] =
    await attendanceRepository.dashboardData(
      schoolId,
      academicYear.id,
    );

  const today = new Date();

  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);

  tomorrow.setDate(
    tomorrow.getDate() + 1,
  );

  /*
   * Today's attendance records.
   *
   * We use the session relation because
   * attendanceDate belongs to the session.
   */
  const threshold = options.threshold ?? 75;
  const lateCountsAsPresent = options.lateCountsAsPresent ?? true;

  const [todayClassSessions, lowAttendance] = await Promise.all([
    attendanceRepository.todayClassAttendance(
      schoolId,
      academicYear.id,
      today,
      tomorrow,
    ),
    attendanceRepository.lowAttendanceSummary(
      schoolId,
      academicYear.id,
      academicYear.attendanceMode,
      threshold,
      undefined,
      undefined,
      undefined,
      undefined,
      lateCountsAsPresent,
    ),
  ]);

  const classTotals = new Map<
    string,
    { className: string; total: number; attended: number }
  >();

  const todayStatusCounts = {
    PRESENT: 0,
    ABSENT: 0,
    LATE: 0,
    LEAVE: 0,
  };

  for (const session of todayClassSessions) {
    const current = classTotals.get(session.class.id) ?? {
      className: session.class.name,
      total: 0,
      attended: 0,
    };

    for (const record of session.records) {
      current.total++;
      todayStatusCounts[record.status]++;
      if (record.status === "PRESENT" || (lateCountsAsPresent && record.status === "LATE")) {
        current.attended++;
      }
    }

    classTotals.set(session.class.id, current);
  }

  const topClasses = Array.from(classTotals.entries())
    .map(([classId, value]) => ({
      classId,
      className: value.className,
      totalStudents: value.total,
      present: value.attended,
      attendancePercentage:
        value.total > 0
          ? Number(((value.attended / value.total) * 100).toFixed(2))
          : 0,
    }))
    .filter((item) => item.totalStudents > 0)
    .sort(
      (a, b) =>
        b.attendancePercentage - a.attendancePercentage ||
        a.className.localeCompare(b.className),
    )
    .slice(0, 3);

  const present = todayStatusCounts.PRESENT;
  const absent = todayStatusCounts.ABSENT;
  const late = todayStatusCounts.LATE;
  const leave = todayStatusCounts.LEAVE;
  const totalMarked = present + absent + late + leave;

  const attendancePercentage =
    totalMarked > 0
      ? Number(
          (
            ((present + (lateCountsAsPresent ? late : 0)) /
              totalMarked) *
            100
          ).toFixed(2),
        )
      : 0;

  /*
   * Recent sessions.
   */
  const recentSessions =
    sessions.map((session) => {
      const records = session.records;

      const sessionPresent =
        records.filter(
          (record) =>
            record.status === "PRESENT",
        ).length;

      const sessionAbsent =
        records.filter(
          (record) =>
            record.status === "ABSENT",
        ).length;

      return {
        id: session.id,

        attendanceDate:
          session.attendanceDate,

        sessionType:
          session.sessionType,

        className:
          session.class.name,

        sectionName:
          session.section.name,

        totalStudents:
          records.length,

        present:
          sessionPresent,

        absent:
          sessionAbsent,

        completed: session.locked,
      };
    });

  return {
    summary: {
      totalStudents,

      present,
      absent,
      late,
      leave,

      attendancePercentage,
    },

    recentSessions,
    topClasses,

    alerts: {
      lowAttendanceCount: lowAttendance.lowAttendanceCount,
      threshold,
      countingRule: lateCountsAsPresent
        ? "Present and late records count as attended"
        : "Only present records count as attended",
    },
  };
},

async markFullPresent(
  schoolId: string,
  input: {
    academicYearId: string;
    attendanceDate: string;
    scope:
      | "SCHOOL"
      | "SYLLABUS"
      | "BRANCH"
      | "CLASS"
      | "SECTION";
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
  },
) {
  /*
   * ------------------------------------------------------------------------
   * Validate scope
   * ------------------------------------------------------------------------
   */

  if (
    input.scope === "SYLLABUS" &&
    !input.syllabusId
  ) {
    throw new Error("Syllabus is required.");
  }

  if (
    input.scope === "BRANCH" &&
    (!input.syllabusId || !input.branchId)
  ) {
    throw new Error("Syllabus and branch are required.");
  }

  if (
    input.scope === "CLASS" &&
    !input.classId
  ) {
    throw new Error(
      "Class is required.",
    );
  }

  if (
    input.scope === "SECTION" &&
    (!input.classId ||
      !input.sectionId)
  ) {
    throw new Error(
      "Class and section are required.",
    );
  }

  /*
   * ------------------------------------------------------------------------
   * Validate academic year
   * ------------------------------------------------------------------------
   */

  const academicYear =
    await academicYearRepository.findById(
      input.academicYearId,
      schoolId,
    );

  if (!academicYear) {
    throw new Error(
      "Academic year not found.",
    );
  }

  /*
   * ------------------------------------------------------------------------
   * Build enrollment filters
   * ------------------------------------------------------------------------
   *
   * SCHOOL
   *   → all active enrollments
   *
   * CLASS
   *   → all active enrollments in selected class
   *
   * SECTION
   *   → all active enrollments in selected class + section
   */

  const filters = {
    ...(input.scope !== "SCHOOL" && input.syllabusId
      ? { syllabusId: input.syllabusId }
      : {}),
    ...(["BRANCH", "CLASS", "SECTION"].includes(input.scope) && input.branchId
      ? { branchId: input.branchId }
      : {}),
    ...(input.scope !== "SCHOOL" &&
    input.classId
      ? {
          classId: input.classId,
        }
      : {}),

    ...(input.scope === "SECTION" &&
    input.sectionId
      ? {
          sectionId: input.sectionId,
        }
      : {}),
  };

  const attendanceDate =
    new Date(input.attendanceDate);

  /*
   * ------------------------------------------------------------------------
   * ONCE DAILY
   * ------------------------------------------------------------------------
   *
   * One DAILY session is created for every
   * class + section represented in the
   * selected scope.
   */

  if (
    academicYear.attendanceMode ===
    "ONCE_DAILY"
  ) {
    return attendanceRepository.markFullPresent(
      schoolId,
      input.academicYearId,
      attendanceDate,
      "DAILY",
      filters,
      false,
    );
  }

  /*
   * ------------------------------------------------------------------------
   * MORNING + AFTERNOON
   * ------------------------------------------------------------------------
   *
   * Full Present must populate BOTH sessions.
   */

  if (
    academicYear.attendanceMode ===
    "MORNING_AFTERNOON"
  ) {
    const morning =
      await attendanceRepository.markFullPresent(
        schoolId,
        input.academicYearId,
        attendanceDate,
        "MORNING",
        filters,
        false,
      );

    const afternoon =
      await attendanceRepository.markFullPresent(
        schoolId,
        input.academicYearId,
        attendanceDate,
        "AFTERNOON",
        filters,
        false,
      );

    return {
      sessionCount:
        morning.sessionCount +
        afternoon.sessionCount,

      attendanceCount:
        morning.attendanceCount +
        afternoon.attendanceCount,

      lockedSessionIds: [
        ...(morning.lockedSessionIds ?? []),
        ...(afternoon.lockedSessionIds ?? []),
      ],
    };
  }

  /*
   * ------------------------------------------------------------------------
   * EVERY PERIOD
   * ------------------------------------------------------------------------
   *
   * The repository must find today's timetable
   * periods and create/populate a PERIOD session
   * for each applicable class + section + period.
   */

  if (
    academicYear.attendanceMode ===
    "EVERY_PERIOD"
  ) {
    return attendanceRepository.markFullPresentForPeriods(
      schoolId,
      input.academicYearId,
      attendanceDate,
      filters,
      false,
    );
  }

  throw new Error(
    "Unsupported attendance mode.",
  );
},

async markBulkAbsentees(
  schoolId: string,
  input: {
    academicYearId: string;
    attendanceDate: string;
    scope: "SCHOOL" | "SYLLABUS" | "BRANCH" | "CLASS" | "SECTION";
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
    studentIds: string[];
    sessionChoice?: "MORNING" | "AFTERNOON" | "BOTH";
  },
) {
  if (input.scope !== "SCHOOL" && !input.classId) {
    if (input.scope === "SYLLABUS" && !input.syllabusId) {
      throw new Error("Syllabus is required.");
    }
    if (input.scope === "BRANCH" && (!input.syllabusId || !input.branchId)) {
      throw new Error("Syllabus and branch are required.");
    }
    if (input.scope === "CLASS" || input.scope === "SECTION") {
      throw new Error("Class is required.");
    }
  }

  if (input.scope === "SECTION" && !input.sectionId) {
    throw new Error("Section is required.");
  }

  const academicYear = await academicYearRepository.findById(
    input.academicYearId,
    schoolId,
  );

  if (!academicYear) {
    throw new Error("Academic year not found.");
  }

  const attendanceDate = new Date(input.attendanceDate);
  const filters = {
    ...(input.scope !== "SCHOOL" && input.syllabusId
      ? { syllabusId: input.syllabusId }
      : {}),
    ...(["BRANCH", "CLASS", "SECTION"].includes(input.scope) && input.branchId
      ? { branchId: input.branchId }
      : {}),
    ...(input.scope !== "SCHOOL" && input.classId
      ? { classId: input.classId }
      : {}),
    ...(input.scope === "SECTION" && input.sectionId
      ? { sectionId: input.sectionId }
      : {}),
  };

  let sessionTypes: ("DAILY" | "MORNING" | "AFTERNOON" | "PERIOD")[];

  if (academicYear.attendanceMode === "ONCE_DAILY") {
    sessionTypes = ["DAILY"];
  } else if (academicYear.attendanceMode === "MORNING_AFTERNOON") {
    const choices =
      input.sessionChoice === "MORNING"
        ? (["MORNING"] as const)
        : input.sessionChoice === "AFTERNOON"
          ? (["AFTERNOON"] as const)
          : (["MORNING", "AFTERNOON"] as const);

    sessionTypes = [...choices];
  } else {
    sessionTypes = ["PERIOD"];
  }

  return attendanceRepository.markStudentsAbsent(
    schoolId,
    input.academicYearId,
    attendanceDate,
    input.studentIds,
    sessionTypes,
    filters,
    true,
  );
}
};
