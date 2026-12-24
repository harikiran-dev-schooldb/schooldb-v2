import { sortRoster } from "@/lib/roster-order";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { PromotionInput } from "../services/student-enrollment.service";

export const studentEnrollmentRepository = {
  async list(
    where: Prisma.StudentEnrollmentWhereInput,
    options?: {
      skip?: number;
      take?: number;
    },
  ) {
    const scoped = { AND: [where, { active: true, student: { status: "ACTIVE" as const } }] };
    const candidates = await prisma.studentEnrollment.findMany({
      where: scoped,
      select: { id: true, rollNo: true, student: { select: { admissionNo: true } },
        class: { select: { name: true, displayOrder: true } }, section: { select: { name: true, displayOrder: true } },
        academicYear: { select: { startDate: true } },
      },
    });
    const ordered = sortRoster(candidates).sort((a,b) => b.academicYear.startDate.getTime() - a.academicYear.startDate.getTime());
    const ids = ordered.slice(options?.skip ?? 0, options?.take === undefined ? undefined : (options?.skip ?? 0) + options.take).map(row => row.id);
    const rows = await prisma.studentEnrollment.findMany({
      where: { AND: [scoped, { id: { in: ids } }] },
      include: {
        student: true,
        academicYear: true,
        class: true,
        section: true,
      },

      orderBy: [
        { academicYear: { startDate: "desc" } },
        { class: { displayOrder: "asc" } },
        { section: { displayOrder: "asc" } },
        { rollNo: { sort: "asc", nulls: "last" } },
        { student: { fullName: "asc" } },
      ],
    });
    const positions = new Map(ids.map((id,index) => [id,index]));
    return rows.sort((a,b) => positions.get(a.id)! - positions.get(b.id)!);
  },

  count(where: Prisma.StudentEnrollmentWhereInput) {
    return prisma.studentEnrollment.count({
      where: { AND: [where, { active: true, student: { status: "ACTIVE" } }] },
    });
  },

  findById(id: string, schoolId: string) {
    return prisma.studentEnrollment.findFirst({
      where: { id, schoolId },
      include: {
        student: true,
        academicYear: true,
        class: true,
        section: true,
      },
    });
  },

  create(
    data: Prisma.StudentEnrollmentCreateInput,
    client: Pick<Prisma.TransactionClient, "studentEnrollment"> = prisma,
  ) {
    return client.studentEnrollment.create({
      data,
      include: {
        student: true,
        academicYear: true,
        class: true,
        section: true,
      },
    });
  },

  update(
    id: string,
    schoolId: string,
    data: Prisma.StudentEnrollmentUpdateInput,
    client: Pick<Prisma.TransactionClient, "studentEnrollment"> = prisma,
  ) {
    return client.studentEnrollment.update({
      where: { id, schoolId },
      data,
      include: {
        student: true,
        academicYear: true,
        class: true,
        section: true,
      },
    });
  },

  findFirst(where: Prisma.StudentEnrollmentWhereInput) {
    return prisma.studentEnrollment.findFirst({ where });
  },

  options(
    schoolId: string,
    filters?: {
      academicYearId?: string;
      classId?: string;
      sectionId?: string;
    },
  ) {
    return prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        active: true,
        student: { status: "ACTIVE" },
        ...(filters?.academicYearId && {
          academicYearId: filters.academicYearId,
        }),
        ...(filters?.classId && { classId: filters.classId }),
        ...(filters?.sectionId && { sectionId: filters.sectionId }),
      },
      include: {
        student: true,
        class: true,
        section: true,
        academicYear: true,
      },
      orderBy: [
        { rollNo: "asc" },
        { student: { fullName: "asc" } },
      ],
    });
  },

  getAttendanceStudents(
    schoolId: string,
    academicYearId: string,
    classId: string,
    sectionId: string,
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
      include: { student: true },
      orderBy: { rollNo: "asc" },
    });
  },

  async promoteMany(
    schoolId: string,
    input: PromotionInput,
    tx: Prisma.TransactionClient,
  ) {
    const sourceEnrollments = await tx.studentEnrollment.findMany({
      where: {
        schoolId,
        studentId: { in: input.studentIds },
        academicYearId: input.sourceAcademicYearId,
        classId: input.sourceClassId,
        sectionId: input.sourceSectionId,
        active: true,
        student: { status: "ACTIVE" },
      },
      include: {
        student: true,
        academicYear: true,
        class: true,
        section: true,
      },
      orderBy: { rollNo: "asc" },
    });

    const existingTarget = await tx.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId: input.targetAcademicYearId,
        studentId: { in: input.studentIds },
      },
      select: { studentId: true },
    });

    const existingStudentIds = new Set(
      existingTarget.map((item) => item.studentId),
    );

    const highestRoll = await tx.studentEnrollment.findFirst({
      where: {
        schoolId,
        academicYearId: input.targetAcademicYearId,
        classId: input.targetClassId,
        sectionId: input.targetSectionId,
        rollNo: { not: null },
      },
      orderBy: { rollNo: "desc" },
      select: { rollNo: true },
    });

    let nextRollNo = (highestRoll?.rollNo ?? 0) + 1;

    const created = [];
    const skipped: Array<{
      studentId: string;
      admissionNo: string;
      fullName: string | null;
      reason: string;
    }> = [];

    const promotedSourceIds: string[] = [];

    for (const source of sourceEnrollments) {
      if (existingStudentIds.has(source.studentId)) {
        skipped.push({
          studentId: source.studentId,
          admissionNo: source.student.admissionNo,
          fullName: source.student.fullName,
          reason: "Student is already enrolled in the target academic year.",
        });
        continue;
      }

      const target = await tx.studentEnrollment.create({
        data: {
          school: { connect: { id: schoolId } },
          student: { connect: { id: source.studentId } },
          academicYear: {
            connect: { id: input.targetAcademicYearId },
          },
          class: { connect: { id: input.targetClassId } },
          section: { connect: { id: input.targetSectionId } },
          rollNo: nextRollNo,
          admissionDate: source.admissionDate,
          active: true,
          promotedFrom: { connect: { id: source.id } },
        },
        include: {
          student: true,
          academicYear: true,
          class: true,
          section: true,
        },
      });

      created.push(target);
      promotedSourceIds.push(source.id);
      nextRollNo += 1;
      existingStudentIds.add(source.studentId);
    }

    if (promotedSourceIds.length > 0) {
      await tx.studentEnrollment.updateMany({
        where: {
          schoolId,
          id: { in: promotedSourceIds },
        },
        data: {
          active: false,
        },
      });
    }

    return {
      created,
      skipped,
    };
  },
};
