import { ReceiptIndianRupee } from "lucide-react";

import { FeeCollectionContainer } from "@/features/student-fees/components/FeeCollectionContainer";
import { isCashfreeConfigured } from "@/features/online-payments/cashfree";
import { isEasebuzzConfigured } from "@/features/online-payments/easebuzz";
import { PERMISSIONS } from "@/lib/access-control";
import { requirePermission } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
};

export default async function FeeCollectionPage({ params }: Props) {
  const { schoolSlug } = await params;
  const membership = await requirePermission(PERMISSIONS.FEE_READ, schoolSlug);
  const allowCashfreePayments =
    isCashfreeConfigured() &&
    membership.school.cashfreeEnabled &&
    hasModuleAccess(membership, "FEES", "MANAGE");
  const allowEasebuzzPayments =
    isEasebuzzConfigured() &&
    membership.school.easebuzzEnabled &&
    hasModuleAccess(membership, "FEES", "MANAGE");
  const allowPartialTermPayments = membership.school.allowPartialTermPayments;

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Page Header */}
      <div className="workspace-page-header">
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <ReceiptIndianRupee className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Fee Collection
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Collect cash or accept secure Cashfree payments in the office.
            </p>
          </div>
        </div>
      </div>

      {/* Fee Collection Workspace */}
      <section className="space-y-3">
        <FeeCollectionContainer
          schoolSlug={schoolSlug}
          allowCashfreePayments={allowCashfreePayments}
          allowEasebuzzPayments={allowEasebuzzPayments}
          allowPartialTermPayments={allowPartialTermPayments}
        />
      </section>
    </div>
  );
}
