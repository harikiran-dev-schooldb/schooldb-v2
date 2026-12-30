import {
  findSetupAcademicYears,
  findSetupCoverageCounts,
  findSetupGoLiveCounts,
} from "./repository";

export async function getSchoolSetupPageData(params: {
  schoolId: string;
  requestedYearId?: string;
  canOpenStructure: boolean;
  canOpenSubjects: boolean;
  canOpenPeriods: boolean;
  canOpenTeachers: boolean;
  canOpenFeePlans: boolean;
  canLoadClasses: boolean;
  canMapSubjects: boolean;
  canAllocateTeachers: boolean;
  canBuildTimetable: boolean;
}) {
  const years = await findSetupAcademicYears(params.schoolId);
  const activeYear = years.find((year) => year.active);
  const year = years.find((item) => item.id === params.requestedYearId) ?? activeYear;

  const [[syllabi, subjects, periods, teachers, plans, classes], [students, templates, privacyPolicy]] =
    await Promise.all([
      findSetupCoverageCounts({
        schoolId: params.schoolId,
        yearId: year?.id,
        canOpenStructure: params.canOpenStructure,
        canOpenSubjects: params.canOpenSubjects,
        canOpenPeriods: params.canOpenPeriods,
        canOpenTeachers: params.canOpenTeachers,
        canOpenFeePlans: params.canOpenFeePlans,
        canLoadClasses: params.canLoadClasses,
        canMapSubjects: params.canMapSubjects,
        canAllocateTeachers: params.canAllocateTeachers,
        canBuildTimetable: params.canBuildTimetable,
      }),
      findSetupGoLiveCounts(params.schoolId),
    ]);

  return {
    years,
    activeYear,
    year,
    syllabi,
    subjects,
    periods,
    teachers,
    plans,
    classes,
    students,
    templates,
    privacyConfigured: Boolean(privacyPolicy),
  };
}
