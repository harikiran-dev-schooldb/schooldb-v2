import { prisma } from "@/lib/prisma";

/**
 * Resolves the effective academicYearId for a school-scoped read route.
 * - Passing "all" / "ALL" explicitly opts into all academic years (`undefined`).
 * - Passing a specific academicYearId uses that ID.
 * - Omitting academicYearId defaults to the school's currently active academic year.
 */
export async function resolveDefaultAcademicYearId(
  schoolId: string,
  requested?: string | null,
): Promise<string | undefined> {
  const trimmed = requested?.trim();
  if (trimmed) {
    if (trimmed.toUpperCase() === "ALL") {
      return undefined;
    }
    return trimmed;
  }

  const activeYear = await prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });

  return activeYear?.id;
}
