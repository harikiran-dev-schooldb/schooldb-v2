import { findActiveFeeAcademicYear, findFeeAcademicYearById } from "./repository";

export async function resolveOutstandingFeesAcademicYearId(params: {
  schoolId: string;
  requestedAcademicYearId?: string;
}) {
  const [activeAcademicYear, requestedYear] = await Promise.all([
    findActiveFeeAcademicYear(params.schoolId),
    params.requestedAcademicYearId
      ? findFeeAcademicYearById(params.schoolId, params.requestedAcademicYearId)
      : Promise.resolve(null),
  ]);
  return requestedYear?.id ?? activeAcademicYear?.id ?? "";
}
