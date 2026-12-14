import { prisma } from "@/lib/prisma";

export async function studentResultOptions(schoolId: string, enrollment: { academicYearId: string; classId: string; sectionId: string }) {
  const scope = { schoolId, classId: enrollment.classId, OR: [{ sectionId: enrollment.sectionId }, { sectionId: null }] };
  const exams = await prisma.exam.findMany({
    where: { schoolId, academicYearId: enrollment.academicYearId, active: true, status: "COMPLETED", schedules: { some: scope } },
    select: { id: true, name: true, schedules: { where: scope, select: { examDate: true }, orderBy: { examDate: "asc" }, take: 1 } },
  });
  return exams.flatMap(exam => exam.schedules[0] ? [{ value: exam.id, label: exam.name, date: exam.schedules[0].examDate }] : [])
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.label.localeCompare(b.label) || a.value.localeCompare(b.value))
    .map(({ value, label }) => ({ value, label }));
}
