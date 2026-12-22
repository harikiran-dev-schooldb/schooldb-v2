import { CircleDollarSign } from "lucide-react";

import { OutstandingFeesContainer } from "@/features/student-fees/components/OutstandingFeesContainer";
import { requireRole, requireTeacherFeatureAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
  searchParams: Promise<{ academicYearId?: string }>;
};

export default async function OutstandingFeesPage({
  params,
  searchParams,
}: Props) {
  const { schoolSlug } = await params;
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "TEACHER"],
    schoolSlug,
  );
  if (membership.role === "TEACHER") {
    await requireTeacherFeatureAccess("FEES", schoolSlug);
  }
  const activeAcademicYear = await prisma.academicYear.findFirst({
    where: {
      schoolId: membership.schoolId,
      active: true,
    },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
  const requested = (await searchParams).academicYearId;
  const requestedYear = requested
    ? await prisma.academicYear.findFirst({
        where: { id: requested, schoolId: membership.schoolId },
        select: { id: true },
      })
    : null;
  const canManageFees = hasModuleAccess(membership, "FEES", "MANAGE");

  return (
    <div className="space-y-5 pb-8">
      <div className="workspace-page-header">
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
            <CircleDollarSign className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Outstanding Fees
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {canManageFees
                ? "Review pending installments, collect payments, and follow up on dues."
                : "Review pending installments for your assigned classes and sections."}
            </p>
          </div>
        </div>
      </div>

      <OutstandingFeesContainer
        schoolSlug={schoolSlug}
        initialAcademicYearId={requestedYear?.id ?? activeAcademicYear?.id ?? ""}
        canSendReminders={canManageFees}
        canCollect={canManageFees}
      />
    </div>
  );
}
