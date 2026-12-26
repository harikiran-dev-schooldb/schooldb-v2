import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const deviceEventSchema = z
  .object({
    schoolSlug: z.string().trim().min(1).optional(),
    studentAdmissionNo: z.string().trim().min(1).optional(),
    employeeCode: z.string().trim().min(1).optional(),
    eventType: z.enum(["CHECK_IN", "CHECK_OUT"]).default("CHECK_IN"),
    timestamp: z.string().datetime().optional(),
    deviceId: z.string().trim().max(120).optional(),
  })
  .refine(
    (d) => Boolean(d.studentAdmissionNo || d.employeeCode),
    "Provide studentAdmissionNo or employeeCode.",
  );

function istDateAndTime(date: Date) {
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
  return {
    date: new Date(`${dateStr}T00:00:00.000Z`),
    time: timeStr,
  };
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const body = await req.json().catch(() => ({}));
    const parsed = deviceEventSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid device event.");
    }

    const deviceSecret = req.headers.get("x-attendance-device-secret");
    const expectedSecret = process.env.ATTENDANCE_DEVICE_SECRET;
    let schoolId: string;
    let actorId = "attendance-device";

    if (expectedSecret && deviceSecret === expectedSecret) {
      if (!parsed.data.schoolSlug) {
        throw new ApiError(400, "schoolSlug is required for device webhook calls.");
      }
      const school = await prisma.school.findUnique({
        where: { slug: parsed.data.schoolSlug },
        select: { id: true },
      });
      if (!school) throw new ApiError(404, "School not found.");
      schoolId = school.id;
    } else {
      const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
      schoolId = tenant.schoolId;
      actorId = tenant.userId;
    }

    const eventTime = parsed.data.timestamp ? new Date(parsed.data.timestamp) : new Date();
    const { date, time } = istDateAndTime(eventTime);
    const deviceRef = parsed.data.deviceId || "QR/RFID";

    if (parsed.data.employeeCode) {
      const teacher = await prisma.teacher.findFirst({
        where: { schoolId, employeeId: parsed.data.employeeCode, active: true },
        select: { id: true, fullName: true },
      });
      if (!teacher) throw new ApiError(404, "Staff member not found.");

      const record = await prisma.staffAttendance.upsert({
        where: {
          schoolId_teacherId_date: {
            schoolId,
            teacherId: teacher.id,
            date,
          },
        },
        create: {
          schoolId,
          teacherId: teacher.id,
          date,
          status: "PRESENT",
          checkIn: parsed.data.eventType === "CHECK_IN" ? time : null,
          checkOut: parsed.data.eventType === "CHECK_OUT" ? time : null,
          source: "DEVICE",
          deviceRef,
          recordedBy: actorId,
        },
        update: {
          ...(parsed.data.eventType === "CHECK_IN"
            ? { checkIn: time, status: "PRESENT" }
            : { checkOut: time }),
          source: "DEVICE",
          deviceRef,
        },
      });
      return ApiResponse.success(
        { type: "STAFF", id: record.id, name: teacher.fullName, time },
        `Recorded staff ${parsed.data.eventType.toLowerCase()} at ${time}.`,
      );
    }

    const student = await prisma.student.findFirst({
      where: {
        schoolId,
        admissionNo: parsed.data.studentAdmissionNo!,
        status: "ACTIVE",
      },
      select: {
        id: true,
        fullName: true,
        enrollments: {
          where: { active: true },
          orderBy: [{ createdAt: "desc" }],
          take: 1,
          select: { academicYearId: true, classId: true, sectionId: true },
        },
      },
    });
    const enrollment = student?.enrollments[0];
    if (!student || !enrollment) {
      throw new ApiError(404, "Active student enrollment not found.");
    }

    const existingSession = await prisma.attendanceSession.findFirst({
      where: {
        schoolId,
        academicYearId: enrollment.academicYearId,
        classId: enrollment.classId,
        sectionId: enrollment.sectionId,
        attendanceDate: date,
        periodId: null,
      },
      select: { id: true, locked: true },
    });

    if (existingSession?.locked) {
      throw new ApiError(409, "Attendance session for today is locked.");
    }

    const sessionId = existingSession
      ? existingSession.id
      : (
          await prisma.attendanceSession.create({
            data: {
              schoolId,
              academicYearId: enrollment.academicYearId,
              classId: enrollment.classId,
              sectionId: enrollment.sectionId,
              attendanceDate: date,
              sessionType: "DAILY",
              remarks: "Created by device check-in",
            },
            select: { id: true },
          })
        ).id;

    const attendance = await prisma.attendance.upsert({
      where: { sessionId_studentId: { sessionId, studentId: student.id } },
      create: {
        schoolId,
        sessionId,
        studentId: student.id,
        status: "PRESENT",
        remarks: `${parsed.data.eventType} via ${deviceRef} at ${time}`,
      },
      update: {
        status: "PRESENT",
        remarks: `${parsed.data.eventType} via ${deviceRef} at ${time}`,
      },
    });

    return ApiResponse.success(
      { type: "STUDENT", id: attendance.id, name: student.fullName, time },
      `Recorded student ${parsed.data.eventType.toLowerCase()} at ${time}.`,
    );
  });
}
