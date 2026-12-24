import { findRolloverAcademicYears } from "./repository";

export async function listRolloverAcademicYears(schoolId: string) {
  return findRolloverAcademicYears(schoolId);
}
