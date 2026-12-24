import { PageHeader } from "@/components/common/PageHeader";
import { AcademicYearRollover } from "@/features/bulk/AcademicYearRollover";
import { requireRole } from "@/lib/auth";
import { listRolloverAcademicYears } from "@/features/bulk/service";

export default async function RolloverPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params; const member = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const years = await listRolloverAcademicYears(member.schoolId);
  return <div className="space-y-6 p-4 pb-12 sm:p-6"><PageHeader eyebrow="Bulk operations" title="Academic-year rollover" description="Safely copy reusable academic setup into a new year, with preview and duplicate protection." /><AcademicYearRollover years={years} /></div>;
}
