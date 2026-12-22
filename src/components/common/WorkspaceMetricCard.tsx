import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type MetricTone = "primary" | "success" | "warning" | "danger" | "teal" | "violet";

const tones: Record<MetricTone, { icon: string; bar: string; border: string; wash: string }> = {
  primary: {
    icon: "bg-secondary text-primary",
    bar: "bg-primary",
    border: "border-primary/20",
    wash: "bg-card",
  },
  success: {
    icon: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    bar: "bg-emerald-600 dark:bg-emerald-400",
    border: "border-emerald-600/20 dark:border-emerald-400/25",
    wash: "bg-card",
  },
  warning: {
    icon: "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    bar: "bg-amber-500 dark:bg-amber-400",
    border: "border-amber-600/25 dark:border-amber-400/25",
    wash: "bg-card",
  },
  danger: {
    icon: "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
    bar: "bg-red-600 dark:bg-red-400",
    border: "border-red-600/25 dark:border-red-400/25",
    wash: "bg-card",
  },
  teal: {
    icon: "bg-secondary text-primary",
    bar: "bg-primary/70",
    border: "border-border/80",
    wash: "bg-card",
  },
  violet: {
    icon: "bg-secondary text-primary",
    bar: "bg-primary/70",
    border: "border-border/80",
    wash: "bg-card",
  },
};

export function WorkspaceMetricCard({ icon: Icon, label, value, helper, tone = "primary", compact = false, className }: { icon: LucideIcon; label: string; value: ReactNode; helper?: ReactNode; tone?: MetricTone; compact?: boolean; className?: string }) {
  const palette = tones[tone];
  if (compact) {
    return <article className={cn("premium-card premium-card-hover relative flex min-w-0 items-center gap-3 overflow-hidden px-3.5 py-2.5", palette.border, palette.wash, className)}>
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[3.5px]", palette.bar)} />
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-black/[0.04] dark:shadow-none dark:ring-white/[0.08]", palette.icon)}><Icon className="size-4" aria-hidden="true" /></div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.07em] text-muted-foreground">{label}</p>
        <p className="mt-0.5 break-words text-lg font-extrabold leading-tight tracking-[-0.025em] tabular-nums text-foreground sm:text-xl">{value}</p>
        {helper != null && <div className="mt-0.5 line-clamp-1 text-[11px] font-medium leading-4 text-muted-foreground">{helper}</div>}
      </div>
    </article>;
  }
  return <article className={cn("premium-card premium-card-hover relative min-w-0 overflow-hidden p-3.5 sm:p-4", palette.border, palette.wash, className)}>
    <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-[3px]", palette.bar)} />
    <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-16 w-24 bg-[radial-gradient(color-mix(in_oklab,var(--primary)_9%,transparent)_1px,transparent_1px)] [background-size:10px_10px] opacity-60" />
    <div className="relative flex items-start justify-between gap-2.5">
      <div className="min-w-0">
        <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
        <p className="mt-1.5 break-words text-2xl leading-tight font-extrabold tracking-[-0.03em] tabular-nums text-foreground">{value}</p>
      </div>
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.55)] ring-1 ring-inset ring-black/[0.04] dark:shadow-none dark:ring-white/[0.08]", palette.icon)}><Icon className="size-4" aria-hidden="true"/></div>
    </div>
    {helper != null && <div className="relative mt-2 border-t border-border/55 pt-2 line-clamp-2 text-[11px] font-medium leading-4 text-muted-foreground">{helper}</div>}
  </article>;
}
