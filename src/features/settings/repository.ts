import { prisma } from "@/lib/prisma";

export async function findPendingStudentProfileImageRequest(studentId: string) {
  return prisma.studentProfileImageRequest.findUnique({
    where: { studentId },
    select: { id: true },
  });
}

export async function findPendingStudentProfileImageRequests(schoolId: string) {
  return prisma.studentProfileImageRequest.findMany({
    where: { schoolId },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      id: true,
      createdAt: true,
      student: {
        select: { fullName: true, admissionNo: true },
      },
    },
  });
}
