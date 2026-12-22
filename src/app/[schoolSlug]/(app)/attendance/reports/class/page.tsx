import { ClassAttendanceReport } from "@/features/attendance/components/ClassAttendanceReport";
import { requireTenant } from "@/lib/auth";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
};

export default async function ClassAttendanceReportPage({ params }: Props) {
  const { schoolSlug } = await params;

  await requireTenant();

  return (
    <div className="min-w-0">
      <ClassAttendanceReport schoolSlug={schoolSlug} />
    </div>
  );
}
