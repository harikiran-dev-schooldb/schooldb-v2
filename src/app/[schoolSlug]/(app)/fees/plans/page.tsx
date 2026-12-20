import { PageHeader } from "@/components/common/PageHeader";
import { AddFeePlanButton } from "@/features/fees/components/AddFeePlanButton";
import { FeePlanTable } from "@/features/fees/components/FeePlanTable";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ClipboardList, Settings2, Upload } from "lucide-react";

export default async function FeePlanPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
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

      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-border/60 bg-muted/20 px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10">
              <ClipboardList className="size-4 text-primary" />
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
