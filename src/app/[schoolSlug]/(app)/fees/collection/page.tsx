import { ReceiptIndianRupee } from "lucide-react";

import { FeeCollectionContainer } from "@/features/student-fees/components/FeeCollectionContainer";
import { isCashfreeConfigured } from "@/features/online-payments/cashfree";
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
    hasModuleAccess(membership, "FEES", "MANAGE");

  return (
    <div className="w-full space-y-4 pb-6">
      {/* Page Header */}
      <div className="workspace-page-header flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10">
          <ReceiptIndianRupee className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Fee Collection
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Collect cash or accept secure Cashfree payments in the office.
          </p>
        </div>
      </div>

      {/* Fee Collection Workspace */}
      <section className="premium-card overflow-hidden rounded-2xl">
        <FeeCollectionContainer
          schoolSlug={schoolSlug}
          allowCashfreePayments={allowCashfreePayments}
        />
      </section>
    </div>
  );
}
