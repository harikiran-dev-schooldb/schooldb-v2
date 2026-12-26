import { PageContainer, PageHeader } from "@/components/common/layout";
import { CashfreeTransactionsView } from "@/features/online-payments/components/CashfreeTransactionsView";
import { requireRole } from "@/lib/auth";

export default async function CashfreePaymentsPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"], schoolSlug);

  return (
    <PageContainer>
      <PageHeader
        title="Cashfree Payments"
        description="View live Cashfree gateway payments, UTRs, settlement dates, and matched SchoolDB fee receipts."
      />
      <CashfreeTransactionsView schoolSlug={schoolSlug} />
    </PageContainer>
  );
}
