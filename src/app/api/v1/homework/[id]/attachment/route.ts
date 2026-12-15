import { apiHandler } from "@/lib/api";
import { requireCurrentTeacher, requireMembership, requireTeacherFeatureAccess } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { validatedPrivateDocumentContents } from "@/lib/private-storage";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  return apiHandler(async () => {
    const membership = await requireMembership();
    const { id } = await params;
    let teacherId: string | undefined;
    if (membership.role === "TEACHER") {
      await requireTeacherFeatureAccess("HOMEWORK");
      teacherId = (await requireCurrentTeacher(membership.schoolId)).id;
    } else if (membership.role !== "SCHOOL_ADMIN" && membership.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "You do not have permission to upload an attachment.");
    }

    const homework = await prisma.homework.findFirst({
      where: { id, schoolId: membership.schoolId, teacherId },
      select: { id: true },
    });
    if (!homework) throw new ApiError(404, "Homework unavailable.");

    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Choose a PDF or image.");
    const contents = new Uint8Array(await validatedPrivateDocumentContents(file));
    const name = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120) || "attachment";
    const data = { name, mimeType: file.type, contents };
    const attachment = await prisma.homeworkAttachment.upsert({
      where: { homeworkId: id },
      create: { ...data, homeworkId: id },
      update: data,
      select: { name: true },
    });
    return ApiResponse.success(attachment);
  });
}

export async function GET(request: Request, { params }: Props) {
  return apiHandler(async () => {
    const { id } = await params;
    const query = new URL(request.url).searchParams;
    const studentId = query.get("studentId");
    if (!studentId) throw new ApiError(400, "Choose a student.");
    const { membership } = await requireStudentAccess(query.get("schoolSlug") || undefined, studentId);
    const assignment = await prisma.homework.findFirst({
      where: { id, schoolId: membership.schoolId, active: true },
      select: { classId: true, sectionId: true, academicYearId: true, assignedDate: true },
    });
    if (!assignment) throw new ApiError(404, "Attachment unavailable.");

    const year = query.get("academicYearId");
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: {
        studentId,
        schoolId: membership.schoolId,
        classId: assignment.classId,
        ...(assignment.sectionId ? { sectionId: assignment.sectionId } : {}),
        ...(year ? { academicYearId: year } : {}),
        ...(assignment.academicYearId
          ? { AND: [{ academicYearId: assignment.academicYearId }] }
          : { academicYear: { startDate: { lte: assignment.assignedDate }, endDate: { gte: assignment.assignedDate } } }),
      },
      select: { id: true },
    });
    if (!enrollment) throw new ApiError(404, "Attachment unavailable.");
    const file = await prisma.homeworkAttachment.findFirst({
      where: { homeworkId: id, homework: { ...assignment, schoolId: membership.schoolId, active: true } },
      select: { contents: true, mimeType: true, name: true },
    });
    if (!file) throw new ApiError(404, "Attachment unavailable.");

    return new Response(new Uint8Array(file.contents), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.name}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
