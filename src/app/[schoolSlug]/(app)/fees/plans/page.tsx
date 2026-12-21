import Link from "next/link";
import { ClipboardList, Upload } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { AddFeePlanButton } from "@/features/fees/components/AddFeePlanButton";
import { FeePlanTable } from "@/features/fees/components/FeePlanTable";

export default async function FeePlanPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  return (
    <div className="space-y-4 pb-8 sm:space-y-5">
      <PageHeader
        eyebrow="Fee Management"
        title="Fee Plans"
        description="Manage fee plans, installment schedules, and student fee assignments."
        action={
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
            <Button asChild variant="outline" className="rounded-xl">
              <Link href={`/${schoolSlug}/bulk-operations/fee-plans`}>
                <Upload className="size-4" />
                Bulk Import
              </Link>
            </Button>
            <AddFeePlanButton />
          </div>
        }
      />

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
        <div className="border-b border-border/60 bg-muted/20 px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <ClipboardList className="size-4" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">
                Fee Plan Directory
              </p>
              <p className="text-xs text-muted-foreground">
                View and manage fee plans and their installment schedules.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 md:p-5">
          <FeePlanTable />
        </div>
      </section>
    </div>
  );
}
