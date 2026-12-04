import { TimetableGenerator } from "@/features/timetable/generator/TimetableGenerator";
import { requireTenant } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { PageHeader } from "@/components/common/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readSetupParam, type SetupSearchParams } from "@/features/school-setup/setup-readiness";

import { AddTimetableButton, TimetableTable } from "@/features/timetable";

import { ClassTimetable } from "@/features/timetable/components/ClassTimetable";

export default async function TimetablePage({ params: routeParams, searchParams }: { params: Promise<{ schoolSlug: string }>; searchParams: SetupSearchParams }) {
  const { schoolSlug } = await routeParams;
  const membership = await requireTenant(schoolSlug);
  const canGenerate = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role) &&
    hasModuleAccess(membership, "TIMETABLE", "MANAGE") &&
    isRouteAllowed(membership.school, "timetable") && isMemberRouteAllowed(membership, "timetable");
  const params = await searchParams;
  const academicYearId = readSetupParam(params, "academicYearId");
  const classId = readSetupParam(params, "classId");
  const sectionId = readSetupParam(params, "sectionId");
  const teacherAllocationId = readSetupParam(params, "teacherAllocationId");
  const initialSelection = academicYearId && teacherAllocationId ? { academicYearId, teacherAllocationId } : undefined;

  return (
    <>
      <PageHeader
        title="Timetable"
        description="Plan, manage and review the school's weekly schedule."
        action={
          <AddTimetableButton
            key={initialSelection ? `${academicYearId}:${teacherAllocationId}` : undefined}
            initialSelection={initialSelection}
          />
        }
      />

      <Tabs defaultValue="grid" className="mt-6 space-y-5">
        <TabsList className={canGenerate ? "grid w-full grid-cols-3 sm:w-[540px]" : "grid w-full grid-cols-2 sm:w-[420px]"}>
          <TabsTrigger value="grid">
            Weekly View
          </TabsTrigger>

          <TabsTrigger value="manage">
            Manage Entries
          </TabsTrigger>
          {canGenerate && <TabsTrigger value="generator">Auto Generate</TabsTrigger>}
        </TabsList>

        <TabsContent value="grid" className="mt-0">
          <ClassTimetable
            key={`${academicYearId ?? ""}:${classId ?? ""}:${sectionId ?? ""}`}
            initialAcademicYearId={academicYearId}
            initialClassId={classId}
            initialSectionId={sectionId}
          />
        </TabsContent>

        <TabsContent value="manage" className="mt-0">
          <TimetableTable />
        </TabsContent>
        {canGenerate && <TabsContent value="generator" className="mt-0"><TimetableGenerator schoolSlug={schoolSlug} /></TabsContent>}
      </Tabs>
    </>
  );
}
