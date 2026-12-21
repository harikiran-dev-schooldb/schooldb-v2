import { Layers } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { AddFeeCategoryButton } from "@/features/fees/components/AddFeeCategoryButton";
import { FeeCategoryTable } from "@/features/fees/components/FeeCategoryTable";

export default function FeeCategoryPage() {
  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        eyebrow="Fee Management"
        title="Fee Categories"
        description="Manage fee categories for the school."
        action={<AddFeeCategoryButton />}
      />

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
        <div className="border-b border-border/60 bg-muted/20 px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Layers className="size-4" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">
                Category Directory
              </p>
              <p className="text-xs text-muted-foreground">
                Organize tuition, transport, lab, and miscellaneous fee heads.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 md:p-5">
          <FeeCategoryTable />
        </div>
      </section>
    </div>
  );
}
