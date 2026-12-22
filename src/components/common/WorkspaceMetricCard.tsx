import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type MetricTone = "primary" | "success" | "warning" | "danger";

const tones: Record<MetricTone, string> = {
  primary: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/15",
  success: "bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300",
  warning: "bg-amber-500/10 text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:text-amber-300",
  danger: "bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300",
};

export function WorkspaceMetricCard({ icon: Icon, label, value, helper, tone = "primary", compact = false, className }: { icon: LucideIcon; label: string; value: ReactNode; helper?: ReactNode; tone?: MetricTone; compact?: boolean; className?: string }) {
  if (compact) {
    return <article className={cn("premium-card premium-card-hover flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3", className)}>
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tones[tone])}><Icon className="size-4.5" aria-hidden="true" /></div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="mt-0.5 break-words text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">{value}</p>
        {helper != null && <div className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted-foreground">{helper}</div>}
      </div>
    </article>;
  }
  return <article className={cn("premium-card premium-card-hover min-w-0 rounded-2xl p-4 sm:p-5", className)}>
    <div className={cn("grid size-10 place-items-center rounded-xl", tones[tone])}><Icon className="size-[19px]" aria-hidden="true"/></div>
    <p className="mt-3.5 text-xs font-semibold text-muted-foreground">{label}</p>
    <p className="mt-1 break-words text-2xl leading-tight font-bold tracking-[-0.03em] tabular-nums">{value}</p>
    {helper != null && <div className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-muted-foreground">{helper}</div>}
  </article>;
}
