import { findActiveReportExams, findReportsScope } from "./repository";

function dateKey(value: Date) {
  return [
    value.getUTCFullYear(),
    String(value.getUTCMonth() + 1).padStart(2, "0"),
    String(value.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function validDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || dateKey(date) !== value ? undefined : value;
}

export async function getReportsPageData(params: {
  schoolId: string;
  academicYearId?: string;
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
  from?: string;
  to?: string;
}) {
  const [academicYear, selectedSyllabus, selectedBranch, selectedClass, selectedSection] = await findReportsScope({
    schoolId: params.schoolId,
    academicYearId: params.academicYearId,
    syllabusId: params.syllabusId,
    branchId: params.branchId,
    classId: params.classId,
    sectionId: params.sectionId,
  });

  if (!academicYear) {
    return {
      academicYear: null,
      selectedSyllabus: null,
      selectedBranch: null,
      selectedClass: null,
      selectedSection: null,
      scope: null,
      exams: [] as Array<{ id: string; name: string }>,
    };
  }

  const defaultTo = new Date();
  if (defaultTo < academicYear.startDate) defaultTo.setTime(academicYear.startDate.getTime());
  if (defaultTo > academicYear.endDate) defaultTo.setTime(academicYear.endDate.getTime());
  const defaultFrom = new Date(defaultTo);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  if (new Date() > academicYear.endDate) defaultFrom.setTime(academicYear.startDate.getTime());
  if (defaultFrom < academicYear.startDate) defaultFrom.setTime(academicYear.startDate.getTime());

  const scope = {
    academicYearId: academicYear.id,
    syllabusId: selectedSyllabus?.id ?? "",
    branchId: selectedBranch?.id ?? "",
    classId: selectedClass?.id ?? "",
    sectionId: selectedSection?.id ?? "",
    from: validDate(params.from) ?? dateKey(defaultFrom),
    to: validDate(params.to) ?? dateKey(defaultTo),
  };

  const exams = await findActiveReportExams({
    schoolId: params.schoolId,
    academicYearId: academicYear.id,
  });

  return { academicYear, selectedSyllabus, selectedBranch, selectedClass, selectedSection, scope, exams };
}
