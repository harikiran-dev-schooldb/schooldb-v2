import { MarkAttendance } from "@/features/attendance/components/MarkAttendance";
import { requireTenant } from "@/lib/auth";

type Props = {
  params: Promise<{
    schoolSlug: string;
    sessionId: string;
  }>;
};

export default async function AttendanceSessionPage({ params }: Props) {
  const { sessionId } = await params;

  await requireTenant();

  return (
    <div className="min-w-0">
      <MarkAttendance key={sessionId} sessionId={sessionId} />
    </div>
  );
}
