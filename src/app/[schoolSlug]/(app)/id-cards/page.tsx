import { CreditCard, Printer } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { IdCardFilters } from "@/features/students/components/id-cards/IdCardFilters";
import { StudentIdCard } from "@/features/students/components/id-cards/StudentIdCard";
import { PrintDocumentButton } from "@/features/students/components/profile/PrintDocumentButton";
import { getIdCardsPageData } from "@/features/students/service";
import { requireTenant } from "@/lib/auth";

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ academicYearId?: string; classId?: string; sectionId?: string; studentId?: string }>;
};

export default async function IdCardsPage({ params, searchParams }: Props) {
  const [{ schoolSlug }, filters] = await Promise.all([params, searchParams]);
  const tenant = await requireTenant(schoolSlug);
  const { academicYearId, shouldLoad, cards, setting, brandedSchool } =
    await getIdCardsPageData({
      schoolId: tenant.schoolId,
      schoolSlug,
      academicYearId: filters.academicYearId,
      classId: filters.classId,
      sectionId: filters.sectionId,
      studentId: filters.studentId,
    });

  return (
    <div className="space-y-6 p-4 pb-12 sm:p-6">
      <PageHeader
        eyebrow="Student Services"
        title="Student ID Cards"
        description="Choose portrait or landscape, set exact millimetre dimensions, and print individually or class-wise."
        action={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground">
              <CreditCard className="size-3.5 text-primary" />
              {setting.orientation === "LANDSCAPE" ? "Landscape" : "Portrait"} · {setting.widthMm}×{setting.heightMm}mm
            </span>
            {cards.length ? <PrintDocumentButton /> : null}
          </div>
        }
      />

      <IdCardFilters
        initialAcademicYearId={academicYearId}
        initialClassId={filters.classId}
        initialSectionId={filters.sectionId}
        initialStudentId={filters.studentId}
        initialSetting={setting}
      />

      {shouldLoad && !cards.length ? (
        <div className="premium-card rounded-3xl border-0 p-12 text-center print:hidden">
          <CreditCard className="mx-auto size-10 text-muted-foreground" />
          <p className="mt-4 font-bold">No enrolled students found</p>
          <p className="mt-1 text-sm text-muted-foreground">Change the academic year, class, section or student selection.</p>
        </div>
      ) : null}

      {cards.length ? (
        <section className="id-card-print space-y-5 rounded-3xl bg-slate-100 p-5 print:rounded-none print:bg-white print:p-0">
          <div className="flex items-center justify-between print:hidden">
            <p className="text-sm font-semibold">{cards.length} card{cards.length === 1 ? "" : "s"} ready</p>
            <div className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-slate-600">
              <Printer className="size-4" />
              {setting.showBack ? "Front and back included" : "Front only"}
            </div>
          </div>
          <div className="id-card-sheet space-y-5 print:space-y-[5mm]">
            {cards.map((student) => <StudentIdCard key={student.admissionNo} school={brandedSchool} student={student} setting={setting} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
