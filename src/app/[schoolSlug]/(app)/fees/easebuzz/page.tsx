import { ShieldCheck } from "lucide-react";

import { EasebuzzTransactionsView } from "@/features/online-payments/components/EasebuzzTransactionsView";
import { isEasebuzzConfigured } from "@/features/online-payments/easebuzz";
import { easebuzzPaymentService } from "@/features/online-payments/services/easebuzz-payment.service";
import { PERMISSIONS } from "@/lib/access-control";
import { requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function EasebuzzPaymentsPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requirePermission(PERMISSIONS.FEE_READ, schoolSlug);
  const configured = isEasebuzzConfigured();
  const initialTransactions = await easebuzzPaymentService.listStaffTransactions(
    membership.schoolId,
  );

  return (
    <div className="w-full space-y-5 pb-8">
      <div className="workspace-page-header">
        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/20 dark:text-brand-accent">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Easebuzz Payments
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View Easebuzz payment orders, receipts, and verify pending transactions.
            </p>
          </div>
        </div>
      </div>

      <EasebuzzTransactionsView
        schoolSlug={schoolSlug}
        configured={configured}
        initialTransactions={initialTransactions}
      />
    </div>
  );
}
