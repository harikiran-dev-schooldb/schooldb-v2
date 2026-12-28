import { sortRoster } from "@/lib/roster-order";
import {
  Prisma,
  AttendanceStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const attendanceInclude = {
  student: true,

  session: {
    include: {
      teacher: true,
      subject: true,
      class: true,
      section: true,
      period: true,
      academicYear: true,
    },
  },
} satisfies Prisma.AttendanceInclude;

export const attendanceRepository = {
  list(
    where: Prisma.AttendanceWhereInput,
    options?: {
      skip?: number;
      take?: number;
    }
  ) {
    return prisma.attendance.findMany({
      where,

      include: attendanceInclude,

      skip: options?.skip,

      take: options?.take,

      orderBy: [
        {
          session: {
            attendanceDate: "desc",
          },
        },
        {
          student: {
            fullName: "asc",
          },
        },
      ],
    });
  },

  count(
    where: Prisma.AttendanceWhereInput
  ) {
    return prisma.attendance.count({
      where,
    });
  },

  get(
    id: string,
    schoolId: string
  ) {
    return prisma.attendance.findFirst({
      where: {
        id,
        schoolId,
      },

      include: attendanceInclude,
    });
  },

  createSession(
    data: Prisma.AttendanceSessionCreateInput
  ) {
    return prisma.attendanceSession.create({
      data,

      include: {
        teacher: true,
        subject: true,
        class: true,
        section: true,
        period: true,
        academicYear: true,
      },
    });
  },

  findSession(
    schoolId: string,
    academicYearId: string,
    classId: string,
    sectionId: string,
    periodId: string,
    attendanceDate: Date
  ) {
    return prisma.attendanceSession.findFirst({
      where: {
        schoolId,
        academicYearId,
        classId,
        sectionId,
        periodId,
        attendanceDate,
      },
    });
  },

  markAttendance(
    data: Prisma.AttendanceCreateInput
  ) {
    return prisma.attendance.create({
      data,

      include: attendanceInclude,
    });
  },

  delete(
    id: string,
    schoolId: string
  ) {
    return prisma.attendance.delete({
      where: {
        id,
        schoolId,
      },
    });
  },

  studentAttendance(
    schoolId: string,
    studentId: string
  ) {
    return prisma.attendance.findMany({
      where: {
        schoolId,
        studentId,
      },

      include: attendanceInclude,

      orderBy: {
        session: {
          attendanceDate: "desc",
        },
      },
    });
  },

  classAttendance(
    schoolId: string,
    classId: string,
    sectionId: string
  ) {
    return prisma.attendance.findMany({
      where: {
        schoolId,

        session: {
          classId,
          sectionId,
        },
      },

      include: attendanceInclude,

      orderBy: {
        session: {
          attendanceDate: "desc",
        },
      },
    });
  },

  todayAttendance(
    schoolId: string,
    attendanceDate: Date
  ) {
    return prisma.attendance.findMany({
      where: {
        schoolId,

        session: {
          attendanceDate,
        },
      },

      include: attendanceInclude,
    });
  },

  getAttendanceStudents(
  schoolId: string,
  academicYearId: string,
  classId: string,
  sectionId: string
) {
  return prisma.studentEnrollment.findMany({
    where: {
      schoolId,
      academicYearId,
      classId,
      sectionId,
      active: true,
      student: { status: "ACTIVE" },
    },

    include: { section: { select: { name: true, displayOrder: true } },  class: { select: { name: true, displayOrder: true } },
      student: {
        select: {
          id: true,
          admissionNo: true,
          fullName: true,
        },
      },
    },

    orderBy: [
      {
        rollNo: "asc",
      },
      {
        student: {
          fullName: "asc",
        },
      },
    ],
  }).then(sortRoster);
},

bulkMarkAttendance(
  schoolId: string,
  input: {
    sessionId: string;
    attendance: {
      studentId: string;
      status: AttendanceStatus;
      remarks?: string;
    }[];
  },
  finalize = false,
) {
  return prisma.$transaction(async (tx) => {
    const session = await tx.attendanceSession.findFirst({
      where: { id: input.sessionId, schoolId },
      select: {
        id: true,
        locked: true,
        academicYearId: true,
        classId: true,
        sectionId: true,
      },
    });
    if (!session) throw new Error("Attendance session not found.");
    if (session.locked) {
      throw new Error("Attendance session is locked and cannot be modified.");
    }

    const uniqueStudentIds = [...new Set(input.attendance.map((item) => item.studentId))];
    if (uniqueStudentIds.length !== input.attendance.length) {
      throw new Error("Each student can appear only once in an attendance register.");
    }
    const eligibleStudents = await tx.studentEnrollment.count({
      where: {
        schoolId,
        academicYearId: session.academicYearId,
        classId: session.classId,
        sectionId: session.sectionId,
        active: true,
        student: { status: "ACTIVE", id: { in: uniqueStudentIds } },
      },
    });
    if (eligibleStudents !== uniqueStudentIds.length) {
      throw new Error("One or more students are outside this attendance register.");
    }
    if (finalize) {
      const rosterSize = await tx.studentEnrollment.count({
        where: {
          schoolId,
          academicYearId: session.academicYearId,
          classId: session.classId,
          sectionId: session.sectionId,
          active: true,
          student: { status: "ACTIVE" },
        },
      });
      if (rosterSize !== uniqueStudentIds.length) {
        throw new Error("Every active student must have a status before attendance can be finalized.");
      }
    }

    await tx.attendance.deleteMany({
      where: {
        sessionId: input.sessionId,
        schoolId,
      },
    });

    await tx.attendance.createMany({
      data: input.attendance.map((item) => ({
        schoolId,

        sessionId: input.sessionId,

        studentId: item.studentId,

        status: item.status,

        remarks: item.remarks,
      })),
    });

    if (finalize) {
      await tx.attendanceSession.update({
        where: { id: session.id },
        data: { locked: true },
      });
    }

    return {
      success: true,
      sessionId: input.sessionId,
      locked: finalize,
    };
  });
},

getSessionStudents(
  schoolId: string,
  sessionId: string
) {
  return prisma.attendanceSession.findFirst({
    where: {
      id: sessionId,
      schoolId,
    },

    include: {
      class: true,

      section: true,

      subject: true,

      teacher: true,

      period: true,

      records: true,

      academicYear: true,
    },
  });
},

findSessionByType(
  schoolId: string,
  academicYearId: string,
  classId: string,
  sectionId: string,
  sessionType: "DAILY" | "MORNING" | "AFTERNOON",
  attendanceDate: Date
) {
  return prisma.attendanceSession.findFirst({
    where: {
      schoolId,
      academicYearId,
      classId,
      sectionId,
      sessionType,
      attendanceDate,
    },
  });
},

listSessions(
  schoolId: string,
  options?: {
    skip?: number;
    take?: number;
    academicYearId?: string;
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
    date?: Date;
    status?: "COMPLETED" | "PENDING";
    scope?: Prisma.AttendanceSessionWhereInput;
  }
) {
  return prisma.attendanceSession.findMany({
    where: {
      schoolId,
      ...(options?.scope && { AND: [options.scope] }),

      ...(options?.academicYearId && {
        academicYearId: options.academicYearId,
      }),

      ...((options?.syllabusId || options?.branchId) && {
        class: {
          ...(options.branchId ? { branchId: options.branchId } : {}),
          ...(options.syllabusId ? { branch: { syllabusId: options.syllabusId } } : {}),
        },
      }),

      ...(options?.classId && {
        classId: options.classId,
      }),

      ...(options?.sectionId && {
        sectionId: options.sectionId,
      }),

      ...(options?.date && {
        attendanceDate: options.date,
      }),

      ...(options?.status && {
        locked: options.status === "COMPLETED",
      }),
    },

    skip: options?.skip,
    take: options?.take,

    include: {
      academicYear: true,
      class: true,
      section: true,
      teacher: true,
      subject: true,
      period: true,

      records: {
        select: {
          status: true,
        },
      },
    },

    orderBy: [
      {
        attendanceDate: "desc",
      },
      {
        createdAt: "desc",
      },
    ],
  });
},

countSessions(
  schoolId: string,
  options?: {
    academicYearId?: string;
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
    date?: Date;
    status?: "COMPLETED" | "PENDING";
    scope?: Prisma.AttendanceSessionWhereInput;
  }
) {
  return prisma.attendanceSession.count({
    where: {
      schoolId,
      ...(options?.scope && { AND: [options.scope] }),

      ...(options?.academicYearId && {
        academicYearId: options.academicYearId,
      }),

      ...((options?.syllabusId || options?.branchId) && {
        class: {
          ...(options.branchId ? { branchId: options.branchId } : {}),
          ...(options.syllabusId ? { branch: { syllabusId: options.syllabusId } } : {}),
        },
      }),

      ...(options?.classId && {
        classId: options.classId,
      }),

      ...(options?.sectionId && {
        sectionId: options.sectionId,
      }),

      ...(options?.date && {
        attendanceDate: options.date,
      }),

      ...(options?.status && {
        locked: options.status === "COMPLETED",
      }),
    },
  });
},

studentAttendanceReport(
  schoolId: string,
  studentId: string,
  academicYearId: string,
  fromDate?: Date,
  toDate?: Date
) {
  return prisma.attendance.findMany({
    where: {
      schoolId,
      studentId,

      session: {
        academicYearId,

        ...(fromDate || toDate
          ? {
              attendanceDate: {
                ...(fromDate && {
                  gte: fromDate,
                }),

                ...(toDate && {
                  lte: toDate,
                }),
              },
            }
          : {}),
      },
    },

    include: {
      session: {
        include: {
          academicYear: true,
          class: true,
          section: true,
          teacher: true,
          subject: true,
          period: true,
        },
      },
    },

    orderBy: {
      session: {
        attendanceDate: "desc",
      },
    },
  });
},

async classAttendanceReport(
  schoolId: string,
  academicYearId: string,
  classId: string,
  sectionId?: string,
  fromDate?: Date,
  toDate?: Date
) {
  const enrollments =
    await prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId,
        classId,
        ...(sectionId ? { sectionId } : {}),
        active: true,
        student: { status: "ACTIVE" },
      },

      select: { class: { select: { name: true, displayOrder: true } },
        studentId: true,
        rollNo: true,

        section: {
          select: { displayOrder: true,
            id: true,
            name: true,
          },
        },

        student: {
          select: {
            id: true,
            admissionNo: true,
            fullName: true,
            imageUrl: true,
          },
        },
      },

      orderBy: [
        {
          rollNo: "asc",
        },
        {
          student: {
            fullName: "asc",
          },
        },
      ],
    }).then(sortRoster);

  const studentIds =
    enrollments.map(
      (item) => item.studentId
    );

  if (studentIds.length === 0) {
    return {
      enrollments,
      records: [],
    };
  }

  const records =
    await prisma.attendance.findMany({
      where: {
        schoolId,
        studentId: {
          in: studentIds,
        },

        session: {
          academicYearId,
          classId,
          ...(sectionId ? { sectionId } : {}),

          ...(fromDate || toDate
            ? {
                attendanceDate: {
                  ...(fromDate && {
                    gte: fromDate,
                  }),

                  ...(toDate && {
                    lte: toDate,
                  }),
                },
              }
            : {}),
        },
      },

      select: {
        studentId: true,
        status: true,

        session: {
  select: {
    id: true,
    attendanceDate: true,
    sessionType: true,
    academicYear: {
      select: {
        id: true,
        attendanceMode: true,
      },
    },
  },
},
      },

      orderBy: {
        session: {
          attendanceDate: "desc",
        },
      },
    });

  return {
    enrollments,
    records,
  };
},

async lowAttendanceSummary(
  schoolId: string,
  academicYearId: string,
  attendanceMode: "ONCE_DAILY" | "MORNING_AFTERNOON" | "EVERY_PERIOD",
  threshold: number,
  classId?: string,
  sectionId?: string,
  fromDate?: Date,
  toDate?: Date,
  lateCountsAsPresent = true,
  syllabusId?: string,
  branchId?: string,
) {
  const branchJoin =
    syllabusId || branchId
      ? Prisma.sql`JOIN "Class" cl ON cl."id" = e."classId" JOIN "AcademicBranch" ab ON ab."id" = cl."branchId"`
      : Prisma.empty;
  const syllabusFilter = syllabusId
    ? Prisma.sql`AND ab."syllabusId" = ${syllabusId}`
    : Prisma.empty;
  const branchFilter = branchId
    ? Prisma.sql`AND cl."branchId" = ${branchId}`
    : Prisma.empty;
  const classFilter = classId
    ? Prisma.sql`AND e."classId" = ${classId}`
    : Prisma.empty;
  const sectionFilter = sectionId
    ? Prisma.sql`AND e."sectionId" = ${sectionId}`
    : Prisma.empty;
  const fromFilter = fromDate
    ? Prisma.sql`AND s."attendanceDate" >= ${fromDate}`
    : Prisma.empty;
  const toFilter = toDate
    ? Prisma.sql`AND s."attendanceDate" <= ${toDate}`
    : Prisma.empty;

  const modeFilter =
    attendanceMode === "MORNING_AFTERNOON"
      ? Prisma.sql`AND s."sessionType"::text IN ('MORNING', 'AFTERNOON')`
      : attendanceMode === "EVERY_PERIOD"
        ? Prisma.sql`AND s."sessionType"::text = 'PERIOD' AND s."periodId" IS NOT NULL`
        : Prisma.empty;

  const opportunity =
    attendanceMode === "ONCE_DAILY"
      ? Prisma.sql`s."attendanceDate"::text`
      : attendanceMode === "MORNING_AFTERNOON"
        ? Prisma.sql`s."attendanceDate"::text || ':' || s."sessionType"::text`
        : Prisma.sql`s."attendanceDate"::text || ':PERIOD:' || s."periodId"`;
  const attendedStatusFilter = lateCountsAsPresent
    ? Prisma.sql`r.status IN ('PRESENT', 'LATE')`
    : Prisma.sql`r.status = 'PRESENT'`;

  const rows = await prisma.$queryRaw<
    Array<{
      totalStudents: bigint;
      lowAttendanceCount: bigint;
      studentsWithoutAttendance: bigint;
    }>
  >(Prisma.sql`
    WITH active_students AS (
      SELECT e."studentId"
      FROM "StudentEnrollment" e
      ${branchJoin}
      WHERE e."schoolId" = ${schoolId}
        AND e."academicYearId" = ${academicYearId}
        AND e."active" = true
        ${syllabusFilter}
        ${branchFilter}
        ${classFilter}
        ${sectionFilter}
    ),
    ranked AS (
      SELECT
        a."studentId",
        a."status"::text AS status,
        ROW_NUMBER() OVER (
          PARTITION BY a."studentId", ${opportunity}
          ORDER BY s."createdAt" DESC, a."createdAt" DESC
        ) AS rn
      FROM "Attendance" a
      JOIN "AttendanceSession" s ON s."id" = a."sessionId"
      JOIN active_students e ON e."studentId" = a."studentId"
      WHERE a."schoolId" = ${schoolId}
        AND s."academicYearId" = ${academicYearId}
        ${modeFilter}
        ${fromFilter}
        ${toFilter}
    ),
    student_summary AS (
      SELECT
        e."studentId",
        COUNT(r.status) FILTER (WHERE r.rn = 1) AS total,
        COUNT(r.status) FILTER (
          WHERE r.rn = 1 AND ${attendedStatusFilter}
        ) AS attended
      FROM active_students e
      LEFT JOIN ranked r ON r."studentId" = e."studentId"
      GROUP BY e."studentId"
    )
    SELECT
      COUNT(*) FILTER (WHERE total > 0)::bigint AS "totalStudents",
      COUNT(*) FILTER (
        WHERE total > 0
          AND (attended::numeric / total::numeric) * 100 < ${threshold}
      )::bigint AS "lowAttendanceCount",
      COUNT(*) FILTER (WHERE total = 0)::bigint AS "studentsWithoutAttendance"
    FROM student_summary
  `);

  const row = rows[0];

  return {
    totalStudents: Number(row?.totalStudents ?? 0),
    lowAttendanceCount: Number(row?.lowAttendanceCount ?? 0),
    studentsWithoutAttendance: Number(row?.studentsWithoutAttendance ?? 0),
  };
},

lowAttendanceReport(
  schoolId: string,
  academicYearId: string,
  classId?: string,
  sectionId?: string,
  syllabusId?: string,
  branchId?: string,
) {
  return prisma.studentEnrollment.findMany({
    where: {
      schoolId,
      academicYearId,
      active: true,
      student: { status: "ACTIVE" },

      ...((syllabusId || branchId) && {
        class: {
          ...(branchId ? { branchId } : {}),
          ...(syllabusId ? { branch: { syllabusId } } : {}),
        },
      }),

      ...(classId && {
        classId,
      }),

      ...(sectionId && {
        sectionId,
      }),
    },

    select: { section: { select: { name: true, displayOrder: true } },  class: { select: { name: true, displayOrder: true } },
      studentId: true,
      rollNo: true,

      student: {
        select: {
          id: true,
          admissionNo: true,
          fullName: true,
        },
      },
    },

    orderBy: [
      {
        rollNo: "asc",
      },
      {
        student: {
          fullName: "asc",
        },
      },
    ],
  }).then(sortRoster);
},

lowAttendanceRecords(
  schoolId: string,
  academicYearId: string,
  studentIds: string[],
  fromDate?: Date,
  toDate?: Date
) {
  if (studentIds.length === 0) {
    return Promise.resolve([]);
  }

  return prisma.attendance.findMany({
    where: {
      schoolId,

      studentId: {
        in: studentIds,
      },

      session: {
        academicYearId,

        ...(fromDate || toDate
          ? {
              attendanceDate: {
                ...(fromDate && {
                  gte: fromDate,
                }),

                ...(toDate && {
                  lte: toDate,
                }),
              },
            }
          : {}),
      },
    },

    select: {
      studentId: true,

      status: true,

      session: {
        select: {
          id: true,
          attendanceDate: true,
          sessionType: true,
          periodId: true,
        },
      },
    },

    orderBy: {
      session: {
        attendanceDate: "desc",
      },
    },
  });
},

updateAttendance(
  sessionId: string,
  studentId: string,
  schoolId: string,
  data: Prisma.AttendanceUpdateInput
) {
  return prisma.attendance.upsert({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId,
      },
    },

    update: data,

    create: {
      school: {
        connect: {
          id: schoolId,
        },
      },

      session: {
        connect: {
          id: sessionId,
        },
      },

      student: {
        connect: {
          id: studentId,
        },
      },

      status: data.status as Prisma.AttendanceCreateInput["status"],

      remarks:
        typeof data.remarks === "string"
          ? data.remarks
          : null,
    },
  });
},

findSessionForCorrection(
  sessionId: string,
  schoolId: string
) {
  return prisma.attendanceSession.findFirst({
    where: {
      id: sessionId,
      schoolId,
    },

    select: {
      id: true,
      schoolId: true,
      locked: true,
    },
  });
},

bulkUpdateAttendance(
  sessionId: string,
  schoolId: string,
  changes: {
    studentId: string;
    status: AttendanceStatus;
    remarks?: string;
  }[],
) {
  return prisma.$transaction(
    async (tx) => {
      const results = [];

      for (const change of changes) {
        const record =
          await tx.attendance.upsert({
            where: {
              sessionId_studentId: {
                sessionId,
                studentId:
                  change.studentId,
              },
            },

            update: {
              status: change.status,
              remarks:
                change.remarks ?? null,
            },

            create: {
              school: {
                connect: {
                  id: schoolId,
                },
              },

              session: {
                connect: {
                  id: sessionId,
                },
              },

              student: {
                connect: {
                  id: change.studentId,
                },
              },

              status: change.status,

              remarks:
                change.remarks ?? null,
            },
          });

        results.push(record);
      }

      return results;
    },
  );
},

lockSession(
  sessionId: string,
  schoolId: string,
) {
  return prisma.attendanceSession.updateMany({
    where: {
      id: sessionId,
      schoolId,
      locked: false,
    },

    data: {
      locked: true,
    },
  });
},

unlockSession(
  sessionId: string,
  schoolId: string,
) {
  return prisma.attendanceSession.updateMany({
    where: {
      id: sessionId,
      schoolId,
      locked: true,
    },
    data: {
      locked: false,
    },
  });
},

lockAllSessions(
  schoolId: string,
  academicYearId: string,
  attendanceDate: Date,
) {
  return prisma.attendanceSession.updateMany({
    where: {
      schoolId,
      academicYearId,
      attendanceDate,
      locked: false,
    },
    data: {
      locked: true,
    },
  });
},

async getSessionsForLocking(
  schoolId: string,
  academicYearId: string,
  attendanceDate: Date,
) {
  const sessions =
    await prisma.attendanceSession.findMany({
      where: {
        schoolId,
        academicYearId,
        attendanceDate,
      },

      select: {
        id: true,
        classId: true,
        sectionId: true,
        periodId: true,
        sessionType: true,
        locked: true,

        _count: {
          select: {
            records: true,
          },
        },
      },

      orderBy: [
        {
          classId: "asc",
        },
        {
          sectionId: "asc",
        },
        {
          periodId: "asc",
        },
      ],
    });

  return sessions;
},

async getEnrollmentCountsForLocking(
  schoolId: string,
  academicYearId: string,
  classSectionPairs: {
    classId: string;
    sectionId: string;
  }[],
) {
  if (classSectionPairs.length === 0) {
    return [];
  }

  return prisma.studentEnrollment.groupBy({
    by: ["classId", "sectionId"],

    where: {
      schoolId,
      academicYearId,
      active: true,

      OR: classSectionPairs.map(
        ({ classId, sectionId }) => ({
          classId,
          sectionId,
        }),
      ),
    },

    _count: {
      studentId: true,
    },
  });
},

dashboardData(
  schoolId: string,
  academicYearId: string,
) {
  return Promise.all([
    prisma.studentEnrollment.count({
      where: {
        schoolId,
        academicYearId,
        active: true,
        student: { status: "ACTIVE" },
      },
    }),

    prisma.attendanceSession.findMany({
      where: {
        schoolId,
        academicYearId,
      },

      orderBy: {
        attendanceDate: "desc",
      },

      take: 8,

      

      select: {
        id: true,
        attendanceDate: true,
        sessionType: true,
        locked: true,

        class: {
          select: {
            name: true,
          },
        },

        section: {
          select: {
            name: true,
          },
        },

        records: {
          select: {
            status: true,
          },
        },
      },
    }),

  ]);
},

todayAttendanceSessions(
  schoolId: string,
  academicYearId: string,
  from: Date,
  to: Date,
) {
  return prisma.attendanceSession.findMany({
    where: {
      schoolId,
      academicYearId,

      attendanceDate: {
        gte: from,
        lt: to,
      },
    },

    select: {
      id: true,
    },
  });
},

todayClassAttendance(
  schoolId: string,
  academicYearId: string,
  from: Date,
  to: Date,
) {
  return prisma.attendanceSession.findMany({
    where: {
      schoolId,
      academicYearId,
      attendanceDate: {
        gte: from,
        lt: to,
      },
    },
    select: {
      class: {
        select: {
          id: true,
          name: true,
        },
      },
      records: {
        select: {
          status: true,
        },
      },
    },
  });
},

attendanceBySessions(
  schoolId: string,
  sessionIds: string[],
) {
  if (sessionIds.length === 0) {
    return Promise.resolve([]);
  }

  return prisma.attendance.findMany({
    where: {
      schoolId,

      sessionId: {
        in: sessionIds,
      },
    },

    select: {
      studentId: true,
      status: true,
    },
  });
},

getCurrent(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: {
      schoolId,
      active: true,
    },
    orderBy: {
      startDate: "desc",
    },
  });
},

async markFullPresent(
  schoolId: string,
  academicYearId: string,
  attendanceDate: Date,
  sessionType: "DAILY" | "MORNING" | "AFTERNOON" | "PERIOD",
  filters?: {
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
  },
  finalize = false,
) {
  const enrollments =
    await prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId,
        active: true,
        student: { status: "ACTIVE" },

        ...(filters?.branchId
          ? { class: { branchId: filters.branchId } }
          : filters?.syllabusId
            ? { class: { branch: { syllabusId: filters.syllabusId } } }
            : {}),

        ...(filters?.classId
          ? {
              classId: filters.classId,
            }
          : {}),

        ...(filters?.sectionId
          ? {
              sectionId:
                filters.sectionId,
            }
          : {}),
      },

      select: { rollNo: true,  section: { select: { name: true, displayOrder: true } },  class: { select: { name: true, displayOrder: true } },
        id: true,
        studentId: true,
        classId: true,
        sectionId: true,
      },
    }).then(sortRoster);

  if (enrollments.length === 0) {
    return {
      sessionCount: 0,
      attendanceCount: 0,
      lockedSessionIds: [] as string[],
    };
  }

  const groups = new Map<
    string,
    {
      classId: string;
      sectionId: string;
    }
  >();

  for (const enrollment of enrollments) {
    const key =
      `${enrollment.classId}:${enrollment.sectionId}`;

    groups.set(key, {
      classId:
        enrollment.classId,
      sectionId:
        enrollment.sectionId,
    });
  }

  return prisma.$transaction(
    async (tx) => {
      let sessionCount = 0;
      let attendanceCount = 0;
      const lockedSessionIds: string[] = [];

      for (const group of groups.values()) {
        let session =
          await tx.attendanceSession.findFirst({
            where: {
              schoolId,
              academicYearId,
              classId:
                group.classId,
              sectionId:
                group.sectionId,
              sessionType,
              attendanceDate,
            },
          });

        if (!session) {
          session =
            await tx.attendanceSession.create({
              data: {
                schoolId,
                academicYearId,
                classId:
                  group.classId,
                sectionId:
                  group.sectionId,
                sessionType,
                attendanceDate,
              },
            });

        }

        /*
         * Never modify a locked session.
         */
        if (session.locked) {
          continue;
        }

        sessionCount++;

        const studentIds =
          enrollments
            .filter(
              (enrollment) =>
                enrollment.classId ===
                  group.classId &&
                enrollment.sectionId ===
                  group.sectionId,
            )
            .map(
              (enrollment) =>
                enrollment.studentId,
            );

        /*
         * Create missing rows, then reset the unlocked
         * roster to PRESENT. The caller is finalizing a
         * complete selection, so stale exceptions must not
         * leak into the new register state.
         */
        const existingRecords =
          await tx.attendance.findMany({
            where: {
              sessionId:
                session.id,

              studentId: {
                in: studentIds,
              },
            },

            select: {
              studentId: true,
            },
          });

        const existingStudentIds =
          new Set(
            existingRecords.map(
              (record) =>
                record.studentId,
            ),
          );

        const newStudentIds =
          studentIds.filter(
            (studentId) =>
              !existingStudentIds.has(
                studentId,
              ),
          );

        await tx.attendance.updateMany({
          where: {
            schoolId,
            sessionId: session.id,
            studentId: { in: studentIds },
          },
          data: { status: "PRESENT", remarks: null },
        });

        if (newStudentIds.length > 0) {
          await tx.attendance.createMany({
            data: newStudentIds.map(
              (studentId) => ({
                schoolId,
                sessionId:
                  session.id,
                studentId,
                status: "PRESENT",
              }),
            ),
          });

        }

        attendanceCount += studentIds.length;

        if (finalize) {
          await tx.attendanceSession.update({
            where: { id: session.id },
            data: { locked: true },
          });
          lockedSessionIds.push(session.id);
        }
      }

      return {
        sessionCount,
        attendanceCount,
        lockedSessionIds,
      };
    },
  );
},

async markFullPresentForPeriods(
  schoolId: string,
  academicYearId: string,
  attendanceDate: Date,
  filters?: {
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
  },
  finalize = false,
) {
  /*
   * Prisma WeekDay only supports Monday-Saturday.
   */
  const weekDays = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ] as const;

  const day = weekDays[attendanceDate.getUTCDay()];

  /*
   * Sunday is not part of the Prisma WeekDay enum.
   */
  if (day === "SUNDAY") {
    return {
      sessionCount: 0,
      attendanceCount: 0,
      lockedSessionIds: [] as string[],
    };
  }

  /*
   * Find today's active timetable entries.
   *
   * Timetable
   *   -> teacherAllocation
   *      -> classId
   *      -> sectionId
   *      -> subjectId
   *      -> teacherId
   *
   * We only need timetable entries belonging
   * to the selected school/year/class/section.
   */
  const timetables =
    await prisma.timetable.findMany({
      where: {
        schoolId,
        academicYearId,
        day,
        active: true,

        teacherAllocation: {
          active: true,

          ...(filters?.branchId
            ? { class: { branchId: filters.branchId } }
            : filters?.syllabusId
              ? { class: { branch: { syllabusId: filters.syllabusId } } }
              : {}),

          ...(filters?.classId
            ? {
                classId: filters.classId,
              }
            : {}),

          ...(filters?.sectionId
            ? {
                sectionId: filters.sectionId,
              }
            : {}),
        },
      },

      select: {
        id: true,
        periodId: true,

        teacherAllocation: {
          select: {
            classId: true,
            sectionId: true,
            subjectId: true,
            teacherId: true,
          },
        },
      },

      orderBy: {
        periodId: "asc",
      },
    });

  if (timetables.length === 0) {
    return {
      sessionCount: 0,
      attendanceCount: 0,
      lockedSessionIds: [] as string[],
    };
  }

  /*
   * Find all active students for the selected scope.
   */
  const enrollments =
    await prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId,
        active: true,
        student: { status: "ACTIVE" },

        ...(filters?.branchId
          ? { class: { branchId: filters.branchId } }
          : filters?.syllabusId
            ? { class: { branch: { syllabusId: filters.syllabusId } } }
            : {}),

        ...(filters?.classId
          ? {
              classId: filters.classId,
            }
          : {}),

        ...(filters?.sectionId
          ? {
              sectionId: filters.sectionId,
            }
          : {}),
      },

      select: { rollNo: true,  section: { select: { name: true, displayOrder: true } },  class: { select: { name: true, displayOrder: true } },
        studentId: true,
        classId: true,
        sectionId: true,
      },
    }).then(sortRoster);

  if (enrollments.length === 0) {
    return {
      sessionCount: 0,
      attendanceCount: 0,
      lockedSessionIds: [] as string[],
    };
  }

  return prisma.$transaction(
    async (tx) => {
      let sessionCount = 0;
      let attendanceCount = 0;
      const lockedSessionIds: string[] = [];

      /*
       * Each timetable entry represents one period
       * for one class/section.
       */
      for (const timetable of timetables) {
        const {
          classId,
          sectionId,
          subjectId,
          teacherId,
        } = timetable.teacherAllocation;

        /*
         * Find the students belonging to this
         * particular class + section.
         */
        const studentIds =
          enrollments
            .filter(
              (enrollment) =>
                enrollment.classId === classId &&
                enrollment.sectionId === sectionId,
            )
            .map(
              (enrollment) =>
                enrollment.studentId,
            );

        if (studentIds.length === 0) {
          continue;
        }

        /*
         * Find existing PERIOD session.
         */
        let session =
          await tx.attendanceSession.findFirst({
            where: {
              schoolId,
              academicYearId,
              classId,
              sectionId,
              periodId: timetable.periodId,
              sessionType: "PERIOD",
              attendanceDate,
            },
          });

        /*
         * Create the period session if it doesn't
         * already exist.
         */
        if (!session) {
          session =
            await tx.attendanceSession.create({
              data: {
                schoolId,
                academicYearId,
                classId,
                sectionId,
                periodId:
                  timetable.periodId,
                subjectId,
                teacherId,
                sessionType: "PERIOD",
                attendanceDate,
              },
            });

        }

        /*
         * Never modify a locked session.
         */
        if (session.locked) {
          continue;
        }

        sessionCount++;

        /*
         * Get attendance records that already exist.
         */
        const existingRecords =
          await tx.attendance.findMany({
            where: {
              sessionId: session.id,
              studentId: {
                in: studentIds,
              },
            },

            select: {
              studentId: true,
            },
          });

        const existingStudentIds =
          new Set(
            existingRecords.map(
              (record) =>
                record.studentId,
            ),
          );

        /*
         * Create missing rows, then reset the unlocked period
         * roster to PRESENT before applying any bulk exceptions.
         */
        const newStudentIds =
          studentIds.filter(
            (studentId) =>
              !existingStudentIds.has(
                studentId,
              ),
          );

        await tx.attendance.updateMany({
          where: {
            schoolId,
            sessionId: session.id,
            studentId: { in: studentIds },
          },
          data: { status: "PRESENT", remarks: null },
        });

        if (newStudentIds.length > 0) {
          await tx.attendance.createMany({
            data: newStudentIds.map(
              (studentId) => ({
                schoolId,
                sessionId: session.id,
                studentId,
                status: "PRESENT",
              }),
            ),
          });

        }

        attendanceCount += studentIds.length;

        if (finalize) {
          await tx.attendanceSession.update({
            where: { id: session.id },
            data: { locked: true },
          });
          lockedSessionIds.push(session.id);
        }
      }

      return {
        sessionCount,
        attendanceCount,
        lockedSessionIds,
      };
    },
  );
},

async markStudentsAbsent(
  schoolId: string,
  academicYearId: string,
  attendanceDate: Date,
  studentIds: string[],
  sessionTypes: ("DAILY" | "MORNING" | "AFTERNOON" | "PERIOD")[],
  filters?: {
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
  },
  finalize = false,
) {
  const uniqueStudentIds = [...new Set(studentIds)];

  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      schoolId,
      academicYearId,
      active: true,
      student: { status: "ACTIVE" },
      studentId: { in: uniqueStudentIds },
      ...(filters?.branchId
        ? { class: { branchId: filters.branchId } }
        : filters?.syllabusId
          ? { class: { branch: { syllabusId: filters.syllabusId } } }
          : {}),
      ...(filters?.classId ? { classId: filters.classId } : {}),
      ...(filters?.sectionId ? { sectionId: filters.sectionId } : {}),
    },
    select: { rollNo: true,  section: { select: { name: true, displayOrder: true } },  class: { select: { name: true, displayOrder: true } },
      studentId: true,
      classId: true,
      sectionId: true,
    },
  }).then(sortRoster);

  if (enrollments.length !== uniqueStudentIds.length) {
    throw new Error(
      "One or more selected students are outside the selected attendance scope.",
    );
  }

  const sessions = await prisma.attendanceSession.findMany({
    where: {
      schoolId,
      academicYearId,
      attendanceDate,
      sessionType: { in: sessionTypes },
      ...(filters?.branchId
        ? { class: { branchId: filters.branchId } }
        : filters?.syllabusId
          ? { class: { branch: { syllabusId: filters.syllabusId } } }
          : {}),
      ...(filters?.classId ? { classId: filters.classId } : {}),
      ...(filters?.sectionId ? { sectionId: filters.sectionId } : {}),
    },
    select: {
      id: true,
      classId: true,
      sectionId: true,
      locked: true,
    },
  });

  if (sessions.length === 0) {
    throw new Error("No attendance sessions are available for the selected students.");
  }

  if (sessions.some((session) => session.locked)) {
    throw new Error(
      "A selected attendance session is locked. Unlock it before changing absentees.",
    );
  }

  return prisma.$transaction(async (tx) => {
    let attendanceCount = 0;
    const affectedStudents = new Set<string>();
    const lockedSessionIds: string[] = [];

    for (const session of sessions) {
      const studentsInSession = enrollments
        .filter(
          (enrollment) =>
            enrollment.classId === session.classId &&
            enrollment.sectionId === session.sectionId,
        )
        .map((enrollment) => enrollment.studentId);

      if (studentsInSession.length > 0) {
        const updated = await tx.attendance.updateMany({
          where: {
            schoolId,
            sessionId: session.id,
            studentId: { in: studentsInSession },
          },
          data: { status: "ABSENT" },
        });

        attendanceCount += updated.count;
        if (updated.count > 0) {
          studentsInSession.forEach((studentId) => affectedStudents.add(studentId));
        }
      }

      if (finalize) {
        await tx.attendanceSession.update({
          where: { id: session.id },
          data: { locked: true },
        });
        lockedSessionIds.push(session.id);
      }
    }

    return {
      studentCount: affectedStudents.size,
      attendanceCount,
      sessionCount: sessions.length,
      lockedSessionIds,
    };
  });
},
};
