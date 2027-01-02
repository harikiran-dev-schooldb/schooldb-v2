import { CalendarCheck2 } from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Card, CardContent } from "@/components/ui/card";
import { ReportExportCenter } from "@/features/reports/ReportExportCenter";
import { ReportExportHistory } from "@/features/reports/ReportExportHistory";
import { ReportsFilters } from "@/features/reports/ReportsFilters";
import { ReportStudio } from "@/features/reports/ReportStudio";
import { PrincipalBriefing } from "@/features/reports/PrincipalBriefing";
import { STUDIO_CATALOG, type StudioKind } from "@/features/reports/studio-core";
import { getReportsPageData } from "@/features/reports/service";
import { requireRoleStrict as requireRole } from "@/lib/auth";

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    academicYearId?: string;
    syllabusId?: string;
    branchId?: string;
    classId?: string;
    sectionId?: string;
    from?: string;
    to?: string;
    studio?: string;
    view?: string;
  }>;
};

export default async function ReportsPage({ params, searchParams }: Props) {
  const [{ schoolSlug }, requested] = await Promise.all([params, searchParams]);
  const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);

  const { academicYear, selectedSyllabus, selectedBranch, selectedClass, selectedSection, scope, exams } =
    await getReportsPageData({
      schoolId: membership.schoolId,
      academicYearId: requested.academicYearId,
      syllabusId: requested.syllabusId,
      branchId: requested.branchId,
      classId: requested.classId,
      sectionId: requested.sectionId,
      from: requested.from,
      to: requested.to,
    });

  if (!academicYear || !scope) {
    return (
      <PageContainer>
        <PageHeader
          title="Reports"
          description="Download school records and operational reports from one place."
        />
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center text-center">
            <CalendarCheck2 className="size-10 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-bold">No academic year available</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add and activate an academic year to enable academic and fee report filters.
            </p>
          </CardContent>
        </Card>
        <ReportExportCenter
          schoolSlug={schoolSlug}
          filters={{ academicYearId: "", syllabusId: "", branchId: "", classId: "", sectionId: "", from: "", to: "" }}
          exams={[]}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Reports"
        description="Ask for a report, save your formats and track the decisions that follow."
      />
      <PrincipalBriefing actor={membership} />
      <ReportStudio
        key={`studio:${scope.academicYearId}:${scope.syllabusId}:${scope.branchId}:${scope.classId}:${scope.sectionId}:${scope.from}:${scope.to}`}
        schoolSlug={schoolSlug}
        initial={scope}
        initialKind={requested.studio && Object.hasOwn(STUDIO_CATALOG, requested.studio) ? requested.studio as StudioKind : "attendance"}
        initialView={requested.view}
        standardReports={
          <>
            <ReportsFilters
              key={`${scope.academicYearId}:${scope.syllabusId}:${scope.branchId}:${scope.classId}:${scope.sectionId}:${scope.from}:${scope.to}`}
              schoolSlug={schoolSlug}
              initial={scope}
              view="standard"
            />
            <ReportExportCenter
              schoolSlug={schoolSlug}
              filters={scope}
              labels={{
                academicYear: academicYear.name,
                syllabusName: selectedSyllabus?.name,
                branchName: selectedBranch?.name,
                className: selectedClass?.name,
                sectionName: selectedSection?.name,
              }}
              exams={exams}
            />
          </>
        }
        history={<ReportExportHistory />}
      />
    </PageContainer>
  );
}
