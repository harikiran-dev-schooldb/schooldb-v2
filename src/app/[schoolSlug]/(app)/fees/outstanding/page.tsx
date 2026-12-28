import { CircleDollarSign } from "lucide-react";

import { OutstandingFeesContainer } from "@/features/student-fees/components/OutstandingFeesContainer";
import { resolveOutstandingFeesAcademicYearId } from "@/features/student-fees/service";
import type { OutstandingStatusFilter } from "@/features/student-fees/types/outstanding-fees";
import { requireRole, requireTeacherFeatureAccess } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
  searchParams: Promise<{
    academicYearId?: string;
    installmentName?: string;
    termName?: string;
    status?: string;
  }>;
};

const VALID_STATUS = new Set<OutstandingStatusFilter>([
  "ALL",
  "OVERDUE",
  "PARTIAL",
  "PENDING",
]);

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
  const paramsResolved = await searchParams;
  const initialAcademicYearId = await resolveOutstandingFeesAcademicYearId({
    schoolId: membership.schoolId,
    requestedAcademicYearId: paramsResolved.academicYearId,
  });
  const initialTermName = (
    paramsResolved.termName ??
    paramsResolved.installmentName ??
    ""
  )
    .trim()
    .slice(0, 120);
  const requestedStatus = (paramsResolved.status ?? "ALL").toUpperCase() as OutstandingStatusFilter;
  const initialStatus: OutstandingStatusFilter = VALID_STATUS.has(requestedStatus)
    ? requestedStatus
    : "ALL";
  const canManageFees = hasModuleAccess(membership, "FEES", "MANAGE");
  const allowPartialTermPayments = membership.school.allowPartialTermPayments;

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
                ? "Track pending student terms, collect full or partial term payments, and follow up on overdue balances."
                : "Review pending student terms for your assigned classes and sections."}
            </p>
          </div>
        </div>
      </div>

      <OutstandingFeesContainer
        schoolSlug={schoolSlug}
        initialAcademicYearId={initialAcademicYearId}
        initialInstallmentName={initialTermName}
        initialStatus={initialStatus}
        canSendReminders={canManageFees}
        canCollect={canManageFees}
        allowPartialTermPayments={allowPartialTermPayments}
      />
    </div>
  );
}
