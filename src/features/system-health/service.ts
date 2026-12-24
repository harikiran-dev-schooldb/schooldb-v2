import { findSystemHealthMetrics } from "./repository";

export async function getSystemHealthPageData(schoolId: string) {
  const [
    academicYear,
    staffCount,
    studentCount,
    messageCounts,
    documentCounts,
    pushJobs,
    provisionJobs,
    unlinkedStudents,
    unlinkedTeachers,
    exportJobs,
  ] = await findSystemHealthMetrics(schoolId);

  return {
    academicYear,
    staffCount,
    studentCount,
    messageCounts,
    documentCounts,
    pushJobs,
    provisionJobs,
    unlinkedStudents,
    unlinkedTeachers,
    exportJobs,
  };
}
