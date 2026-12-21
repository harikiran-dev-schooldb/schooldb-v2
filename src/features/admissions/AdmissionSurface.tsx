import type { ReactNode } from "react";
import { ArrowUpRight, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { WorkspaceMetricCard } from "@/components/common/WorkspaceMetricCard";

export function AdmissionHero({ eyebrow = "Admissions workspace", title, description, aside, children }: { eyebrow?: string; title: string; description: string; aside?: ReactNode; children?: ReactNode }) {
  return <section className="rounded-2xl border border-slate-200/80 bg-white/95 px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900/95">
    <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
      <div className="min-w-0 max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
          <Sparkles className="size-3.5" />
          {eyebrow}
        </p>
        <h2 className="mt-1 text-xl font-extrabold tracking-[-0.025em] text-slate-950 dark:text-slate-50 sm:text-2xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
        {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
      </div>
      {aside ? <div className="w-full shrink-0 xl:w-auto">{aside}</div> : null}
    </div>
  </section>;
}

export function AdmissionMetric({ icon, label, value, helper, tone = "primary" }: { icon: LucideIcon; label: string; value: ReactNode; helper: string; tone?: "primary" | "success" | "warning" | "danger" }) {
  return <WorkspaceMetricCard icon={icon} label={label} value={value} helper={helper} tone={tone} compact />;
}

export function AdmissionAction({ href, icon: Icon, title, description }: { href: string; icon: LucideIcon; title: string; description: string }) {
  return <Link href={href} className="group premium-card relative min-h-36 overflow-hidden rounded-2xl p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
    <div className="flex items-start justify-between gap-3"><div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="size-5" /></div><ArrowUpRight className="size-4 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" /></div><h3 className="mt-4 font-bold tracking-tight">{title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
  </Link>;
}
