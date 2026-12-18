import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasModuleAccess } from "@/lib/staff-permissions";

export async function GET() {
  return apiHandler(async () => {
    const membership = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "ACCOUNTANT",
      "RECEPTIONIST",
    ]);
    if (!hasModuleAccess(membership, "ACADEMICS", "VIEW")) {
      return ApiResponse.error("You do not have permission to view classes.", 403);
    }

    const schoolId = membership.schoolId;
    const activeYear = await prisma.academicYear.findFirst({
      where: { schoolId, active: true },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true },
    });

    const enrollmentFilter = activeYear
      ? { active: true, academicYearId: activeYear.id }
      : { active: true };

    const classTeacherFilter = activeYear
      ? { active: true, academicYearId: activeYear.id }
      : { active: true };

    const classes = await prisma.class.findMany({
      where: { schoolId, active: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        code: true,
        branch: { select: { id: true, name: true } },
        sections: {
          where: { active: true },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                enrollments: { where: enrollmentFilter },
              },
            },
            classTeacherAssignments: {
              where: classTeacherFilter,
              take: 1,
              select: {
                teacher: { select: { fullName: true } },
              },
            },
          },
        },
        _count: {
          select: {
            enrollments: { where: enrollmentFilter },
          },
        },
      },
    });

    const branchMap = new Map<string, string>();
    let totalSections = 0;
    let totalStudents = 0;

    const items = classes.map((cls) => {
      const branchName = cls.branch?.name || cls.code || "General";
      const branchKey = cls.branch?.id || branchName;
      branchMap.set(branchKey, branchName);

      const sections = cls.sections.map((sec) => ({
        id: sec.id,
        name: sec.name,
        students: sec._count.enrollments,
        classTeacher: sec.classTeacherAssignments[0]?.teacher?.fullName ?? null,
      }));

      totalSections += sections.length;
      const studentCount = cls._count.enrollments;
      totalStudents += studentCount;

      return {
        id: cls.id,
        name: cls.name,
        code: cls.code || "",
        branchId: branchKey,
        branchName,
        studentCount,
        sectionCount: sections.length,
        sections,
      };
    });

    const branches = Array.from(branchMap.entries()).map(([id, name]) => ({ id, name }));

    return ApiResponse.success({
      academicYearName: activeYear?.name ?? null,
      summary: {
        classes: items.length,
        sections: totalSections,
        students: totalStudents,
      },
      branches,
      classes: items,
    });
  });
}
