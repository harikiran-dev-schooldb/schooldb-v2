import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";

export function SelfServicePage({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-4 sm:space-y-5">
      <div className="print:hidden">
        <PageHeader title={title} description={description} action={action} />
      </div>
      {children}
    </section>
  );
}

export function SelfServiceStatCard({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <article className="premium-card min-w-0 px-4 py-3.5 sm:px-5 sm:py-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</p>
    </article>
  );
}

export function SelfServiceEmptyState({
  icon: Icon,
  title,
  description,
  className = "min-h-48",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={`flex ${className} flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border bg-card/75 p-6 text-center`}>
      <span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
