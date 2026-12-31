import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";

const completionSchema = z.object({
  completed: z.boolean(),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ studentId: string; homeworkId: string }> },
) {
  return apiHandler(async () => {
    const { studentId, homeworkId } = await params;
    const { membership } = await requireStudentAccess(undefined, studentId);
    const body = await validateBody(request, completionSchema);

    // Ensure the homework exists and belongs to one of this student's enrollments.
    const enrollments = await prisma.studentEnrollment.findMany({
      where: { schoolId: membership.schoolId, studentId },
      select: { academicYearId: true, classId: true, sectionId: true },
    });
    if (enrollments.length === 0) {
      throw new ApiError(404, "Student enrollment not found.");
    }

    const homework = await prisma.homework.findFirst({
      where: {
        id: homeworkId,
        schoolId: membership.schoolId,
        active: true,
        OR: enrollments.map((enrollment) => ({
          classId: enrollment.classId,
          AND: [
            { OR: [{ sectionId: enrollment.sectionId }, { sectionId: null }] },
            { OR: [{ academicYearId: enrollment.academicYearId }, { academicYearId: null }] },
          ],
        })),
      },
      select: { id: true },
    });
    if (!homework) {
      throw new ApiError(404, "Homework assignment unavailable for this student.");
    }

    const now = new Date();
    const record = await prisma.homeworkCompletion.upsert({
      where: { homeworkId_studentId: { homeworkId, studentId } },
      create: {
        schoolId: membership.schoolId,
        homeworkId,
        studentId,
        completed: body.completed,
        completedAt: body.completed ? now : null,
        markedByUserId: membership.userId,
      },
      update: {
        completed: body.completed,
        completedAt: body.completed ? now : null,
        markedByUserId: membership.userId,
      },
      select: {
        homeworkId: true,
        completed: true,
        completedAt: true,
      },
    });

    return ApiResponse.success({
      homeworkId: record.homeworkId,
      completed: record.completed,
      completedAt: record.completedAt?.toISOString() ?? null,
    });
  });
}
