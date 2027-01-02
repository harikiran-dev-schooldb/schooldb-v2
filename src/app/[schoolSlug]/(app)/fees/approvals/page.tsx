import Link from "next/link";
import { ArrowRight, ReceiptIndianRupee, ShieldCheck } from "lucide-react";

import { getEffectivePermissionsForMembership, requireRoleStrict } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { financeGovernance } from "@/features/finance-governance/service";
import { ApprovalInbox } from "@/features/finance-governance/ApprovalInbox";
import { PolicyControls } from "@/features/finance-governance/PolicyControls";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";

export default async function FinancialApprovalsPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"], schoolSlug);
  const canConfigureFees = getEffectivePermissionsForMembership(actor).modulePermissions.includes("FEES:MANAGE");
  const policies =
    actor.role === "SCHOOL_ADMIN"
      ? await prisma.governancePolicy.findMany({
          where: {
            schoolId: actor.schoolId,
            kind: {
              in: ["FINANCIAL_CONCESSION", "FINANCIAL_EXPENSE_POLICY", "FINANCIAL_EXPORT_POLICY"],
            },
          },
        })
      : [];
  const rows = await financeGovernance.list(actor);
  const initialRequests = rows.map((row) => {
    const payload = row.financialPayload;
    const amount =
      payload &&
      typeof payload === "object" &&
      !Array.isArray(payload) &&
      typeof (payload.concession ?? payload.amount) === "number"
        ? Number(payload.concession ?? payload.amount)
        : null;
    return {
      kind: row.kind,
      refundStatus: row.cashfreeRefunds[0]?.status ?? null,
      id: row.id,
      status: row.status,
      entityLabel: row.entityLabel,
      makerUserId: row.makerUserId,
      amount,
    };
  });

  const pendingCount = initialRequests.filter((row) => row.status === "PENDING").length;

  return (
    <PageContainer>
      <div className="space-y-6">
        <PageHeader
        title="Financial approvals"
        description="Independent review of fee concessions, refunds, payment reversals, expenses, payroll, and sensitive financial exports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link href={`/${schoolSlug}/expenses`}>
                <ReceiptIndianRupee className="size-4" />
                Expenses
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link href={`/${schoolSlug}/audit-logs`}>
                <ShieldCheck className="size-4" />
                Audit trail
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">Pending review</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">Total loaded requests</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">{initialRequests.length}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">Your review role</p>
          <p className="mt-1 text-base font-semibold text-foreground">
            {actor.role === "SCHOOL_ADMIN" ? "School Admin Approver" : "Accountant Requester"}
          </p>
        </div>
      </div>

      {actor.role === "SCHOOL_ADMIN" && canConfigureFees && (
        <PolicyControls
          policies={policies.map((policy) => ({
            kind: policy.kind,
            enabled: policy.enabled,
            threshold: String(policy.threshold),
          }))}
        />
      )}

      <ApprovalInbox
        initialRequests={initialRequests}
        userId={actor.userId}
        canApprove={actor.role === "SCHOOL_ADMIN"}
      />
      </div>
    </PageContainer>
  );
}
