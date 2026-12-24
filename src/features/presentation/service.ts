import {
  findActivePresentationAcademicYear,
  findPresentationAggregateCounts,
} from "./repository";

export async function getPresentationPageData(schoolId: string) {
  const academicYear = await findActivePresentationAcademicYear(schoolId);
  const counts = await findPresentationAggregateCounts(
    schoolId,
    academicYear?.id,
  );
  return {
    academicYear,
    ...counts,
  };
}
