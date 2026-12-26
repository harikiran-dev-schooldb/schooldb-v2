import { notFound, redirect } from "next/navigation";

import { AbsenteeSelectionPage } from "@/features/attendance/components/AbsenteeSelectionPage";
import { getPreparedAbsenteeSession } from "@/features/attendance/service";
import { requireTenant } from "@/lib/auth";

type AttendanceMode = "ONCE_DAILY" | "MORNING_AFTERNOON" | "EVERY_PERIOD";
type Scope = "SCHOOL" | "SYLLABUS" | "BRANCH" | "CLASS" | "SECTION";

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const scopes = new Set<Scope>([
  "SCHOOL",
  "SYLLABUS",
  "BRANCH",
  "CLASS",
  "SECTION",
]);

function valueOf(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

export default async function AttendanceAbsenteesPage({ params, searchParams }: Props) {
  const { schoolSlug } = await params;
  const tenant = await requireTenant(schoolSlug);
  const query = await searchParams;
  const academicYearId = valueOf(query.academicYearId);
  const attendanceDate = valueOf(query.attendanceDate);
  const scope = valueOf(query.scope) as Scope;

  if (
    !academicYearId ||
    !/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate) ||
    !scopes.has(scope)
  ) {
    redirect(`/${schoolSlug}/attendance`);
  }

  const syllabusId = valueOf(query.syllabusId);
  const branchId = valueOf(query.branchId);
  const classId = valueOf(query.classId);
  const sectionId = valueOf(query.sectionId);
  const draftDate = new Date(`${attendanceDate}T00:00:00.000Z`);

  if (
    Number.isNaN(draftDate.getTime()) ||
    draftDate.toISOString().slice(0, 10) !== attendanceDate ||
    (scope !== "SCHOOL" && !syllabusId) ||
    (["BRANCH", "CLASS", "SECTION"].includes(scope) && !branchId) ||
    (["CLASS", "SECTION"].includes(scope) && !classId) ||
    (scope === "SECTION" && !sectionId)
  ) {
    redirect(`/${schoolSlug}/attendance`);
  }

  const prepared = await getPreparedAbsenteeSession({
    schoolId: tenant.schoolId,
    academicYearId,
    attendanceDate: draftDate,
    scope,
    syllabusId,
    branchId,
    classId,
    sectionId,
  });

  if (!prepared) notFound();

  return (
    <AbsenteeSelectionPage
      academicYearId={academicYearId}
      attendanceDate={attendanceDate}
      attendanceMode={prepared.attendanceMode as AttendanceMode}
      scope={scope}
      syllabusId={syllabusId}
      branchId={branchId}
      classId={classId}
      sectionId={sectionId}
      academicPathLabel={valueOf(query.academicPathLabel) || "Prepared student scope"}
    />
  );
}
